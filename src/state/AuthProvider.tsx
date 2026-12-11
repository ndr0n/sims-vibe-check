/**
 * Who is signed in, and whether they have finished onboarding.
 *
 *   loading      → checking
 *   signedOut    → show sign-in
 *   needsProfile → signed in, has not picked a username yet
 *   ready        → the app proper
 *   error        → signed in, but the profile could not be loaded (offline?)
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { getBackend } from '../backend';
import { errorMessage } from '../backend/errors';
import type { Backend, Profile, PublicProfile, SessionUser } from '../backend/types';
import { queryClient } from './queryClient';

export type AuthStatus = 'loading' | 'signedOut' | 'needsProfile' | 'ready' | 'error';

interface AuthValue {
  status: AuthStatus;
  user: SessionUser | null;
  profile: Profile | null;
  errorText: string | null;
  backend: Backend;
  /** Called after onboarding or a profile edit. */
  setProfile: (profile: Profile) => void;
  /** Folds a live profile update (from another device) into the current profile. */
  mergeProfile: (update: PublicProfile) => void;
  retry: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const backend = getBackend();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  // Guards against a slow profile fetch for a previous user finishing late.
  const loadCounter = useRef(0);
  // Who the current state is for (undefined: nothing loaded yet).
  const loadedFor = useRef<string | null | undefined>(undefined);

  const load = useCallback(
    async (sessionUser: SessionUser | null, force = false) => {
      // The same person is reported more than once (at start-up, and whenever
      // their sign-in is refreshed). Reloading would blank the whole app.
      const id = sessionUser?.id ?? null;
      if (!force && loadedFor.current === id) return;
      loadedFor.current = id;
      const ticket = ++loadCounter.current;
      setUser(sessionUser);
      setErrorText(null);
      if (!sessionUser) {
        setProfileState(null);
        setStatus('signedOut');
        queryClient.clear();
        return;
      }
      setStatus('loading');
      try {
        const loaded = await backend.getMyProfile();
        if (ticket !== loadCounter.current) return;
        setProfileState(loaded);
        setStatus(loaded ? 'ready' : 'needsProfile');
      } catch (error) {
        if (ticket !== loadCounter.current) return;
        setErrorText(errorMessage(error));
        setStatus('error');
      }
    },
    [backend],
  );

  useEffect(() => {
    let active = true;
    backend
      .getSessionUser()
      .then((sessionUser) => {
        if (active) void load(sessionUser);
      })
      .catch(() => {
        if (active) void load(null);
      });
    const unsubscribe = backend.onSessionChange((sessionUser) => {
      if (active) void load(sessionUser);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [backend, load]);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      user,
      profile,
      errorText,
      backend,
      setProfile: (next) => {
        setProfileState(next);
        setStatus('ready');
      },
      mergeProfile: (update) => {
        setProfileState((current) => (current && current.id === update.id ? { ...current, ...update } : current));
      },
      retry: () => void load(user, true),
      signOut: async () => {
        try {
          await backend.signOut();
        } finally {
          // Some backends only report sign-out through the listener; make sure
          // the UI leaves the signed-in screens either way.
          void load(null);
        }
      },
    }),
    [status, user, profile, errorText, backend, load],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** The profile of the signed-in user. Only for screens behind the auth gate. */
export function useMyProfile(): Profile {
  const { profile } = useAuth();
  if (!profile) throw new Error('useMyProfile used before the profile was loaded');
  return profile;
}
