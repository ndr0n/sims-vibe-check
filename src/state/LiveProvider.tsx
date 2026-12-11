/**
 * Live data for the signed-in user. Mounted once, behind the auth gate.
 *
 * Owns:
 *  - the store for the user's own needs
 *  - the private realtime channel ("inbox") and what each message does
 *  - the safety nets behind live updates: refetch when the channel connects,
 *    when the app returns to the foreground, and on a slow timer
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import type { Friend, FriendRequest, InboxEvent, InboxStatus } from '../backend/types';
import { applyNeedsToFriends, applyProfileToFriends, sortFriends } from '../features/friends/inboxCache';
import { MyNeedsStore, type MyNeedsState } from '../features/needs/myNeedsStore';
import { BACKSTOP_REFETCH_MS } from '../lib/config';
import { useAuth, useMyProfile } from './AuthProvider';
import { queryKeys } from './queryClient';

interface LiveValue {
  store: MyNeedsStore;
  inboxStatus: InboxStatus;
}

const LiveContext = createContext<LiveValue | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const { backend, mergeProfile } = useAuth();
  const profile = useMyProfile();
  const userId = profile.id;
  const queryClient = useQueryClient();
  const [inboxStatus, setInboxStatus] = useState<InboxStatus>('connecting');
  // Bumped to tear down and rejoin the channel (app back in the foreground).
  const [generation, setGeneration] = useState(0);

  const [store] = useState(() => new MyNeedsStore((patch) => backend.saveMyNeeds(patch)));
  useEffect(() => () => store.dispose(), [store]);

  // Own needs: first load + slow backstop refetch.
  useQuery({
    queryKey: queryKeys.myNeeds,
    queryFn: async () => {
      const snapshot = await backend.getMyNeeds();
      store.applyRemote(snapshot);
      return snapshot;
    },
    refetchInterval: BACKSTOP_REFETCH_MS,
  });

  // Friends and requests are observed here so the backstop refetch runs no
  // matter which tab is open.
  useQuery({
    queryKey: queryKeys.friends,
    queryFn: async () => sortFriends(await backend.listFriends()),
    refetchInterval: BACKSTOP_REFETCH_MS,
  });
  useQuery({
    queryKey: queryKeys.requests,
    queryFn: () => backend.listFriendRequests(),
    refetchInterval: BACKSTOP_REFETCH_MS,
  });

  useEffect(() => {
    const refetchEverything = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myNeeds });
      void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
    };

    const onEvent = (event: InboxEvent) => {
      if (event.type === 'friends_changed') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
        void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
        return;
      }
      if (event.type === 'needs') {
        if (event.needs.userId === userId) {
          store.applyRemote(event.needs);
          return;
        }
        const current = queryClient.getQueryData<Friend[]>(queryKeys.friends);
        if (!current) return;
        const result = applyNeedsToFriends(current, event.needs);
        if (!result.known) void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
        else if (result.friends !== current) queryClient.setQueryData(queryKeys.friends, result.friends);
        return;
      }
      // profile
      if (event.profile.id === userId) {
        mergeProfile(event.profile);
        return;
      }
      const current = queryClient.getQueryData<Friend[]>(queryKeys.friends);
      if (!current) return;
      const result = applyProfileToFriends(current, event.profile);
      if (!result.known) void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
      else if (result.friends !== current) queryClient.setQueryData(queryKeys.friends, sortFriends(result.friends));
    };

    const onStatus = (status: InboxStatus) => {
      setInboxStatus(status);
      // Anything sent while we were not connected was missed: catch up.
      if (status === 'live') refetchEverything();
    };

    return backend.subscribeInbox(userId, onEvent, onStatus);
  }, [backend, userId, store, queryClient, mergeProfile, generation]);

  // Foreground: rejoin the channel (its authorisation may have expired) and
  // catch up. Background: send any edit still waiting.
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return undefined;
      const onVisibility = () => {
        if (document.visibilityState === 'hidden') void store.flushNow();
      };
      document.addEventListener('visibilitychange', onVisibility);
      return () => document.removeEventListener('visibilitychange', onVisibility);
    }
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && previous !== 'active') setGeneration((value) => value + 1);
      if (next !== 'active') void store.flushNow();
      previous = next;
    });
    return () => subscription.remove();
  }, [store]);

  const value = useMemo(() => ({ store, inboxStatus }), [store, inboxStatus]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

function useLive(): LiveValue {
  const value = useContext(LiveContext);
  if (!value) throw new Error('Live data used outside <LiveProvider>');
  return value;
}

export function useMyNeeds(): MyNeedsState & { store: MyNeedsStore } {
  const { store } = useLive();
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  return { ...state, store };
}

export function useInboxStatus(): InboxStatus {
  return useLive().inboxStatus;
}

export function useFriends() {
  const { backend } = useAuth();
  return useQuery({
    queryKey: queryKeys.friends,
    queryFn: async () => sortFriends(await backend.listFriends()),
  });
}

export function useFriendRequests() {
  const { backend } = useAuth();
  return useQuery<FriendRequest[]>({
    queryKey: queryKeys.requests,
    queryFn: () => backend.listFriendRequests(),
  });
}
