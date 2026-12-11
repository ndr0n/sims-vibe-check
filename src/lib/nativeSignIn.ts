/**
 * The platform halves of sign-in: Apple's native sheet and the browser
 * round-trip for Google. They end by handing a token or URL to the backend.
 */

import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { BackendError } from '../backend/errors';
import type { Backend } from '../backend/types';

function isCancellation(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'ERR_REQUEST_CANCELED' || code === 'ERR_CANCELED';
}

export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithApple(backend: Backend): Promise<void> {
  let identityToken: string | null;
  try {
    const credential = await AppleAuthentication.signInAsync({
      // Email only: the app asks for a display name itself during onboarding.
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    identityToken = credential.identityToken;
  } catch (error) {
    if (isCancellation(error)) throw new BackendError('sign_in_cancelled');
    throw new BackendError('sign_in_failed', String((error as Error)?.message ?? error));
  }
  if (!identityToken) throw new BackendError('sign_in_failed', 'Apple returned no identity token');
  await backend.signInWithAppleIdToken(identityToken);
}

/**
 * Asks Apple for a fresh authorization code, used to revoke the app's access
 * when the account is deleted. Null when the person cancels.
 */
export async function getAppleAuthorizationCode(): Promise<string | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    return credential.authorizationCode ?? null;
  } catch (error) {
    if (isCancellation(error)) return null;
    throw new BackendError('sign_in_failed', String((error as Error)?.message ?? error));
  }
}

/** Where the browser sends the person back to: vibecheck://auth-callback in a real build. */
export function oauthRedirectUrl(): string {
  return Linking.createURL('auth-callback');
}

export async function signInWithGoogle(backend: Backend): Promise<void> {
  const redirectTo = oauthRedirectUrl();
  const url = await backend.getOAuthSignInUrl('google', redirectTo);
  const result = await WebBrowser.openAuthSessionAsync(url, redirectTo, { showInRecents: true });
  if (result.type !== 'success') throw new BackendError('sign_in_cancelled');
  await backend.completeOAuthSignIn(result.url);
}
