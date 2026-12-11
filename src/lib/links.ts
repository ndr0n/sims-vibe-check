import { Platform, Share } from 'react-native';

import { formatFriendCode } from '../features/profile/avatars';
import { APP_NAME, APP_SCHEME, WEB_URL } from './config';

/** The link friends open to add someone. A web page when one is hosted, else the app link. */
export function inviteUrl(friendCode: string): string {
  const code = encodeURIComponent(friendCode);
  if (WEB_URL) return `${WEB_URL}/invite?code=${code}`;
  return appInviteUrl(friendCode);
}

/** Opens the app directly: vibecheck://invite?code=… */
export function appInviteUrl(friendCode: string): string {
  return `${APP_SCHEME}://invite?code=${encodeURIComponent(friendCode)}`;
}

export function inviteMessage(friendCode: string): string {
  return `Add me on ${APP_NAME}! My friend code is ${formatFriendCode(friendCode)}: ${inviteUrl(friendCode)}`;
}

/** Opens the system share sheet. Returns false where sharing is not available (caller can copy instead). */
export async function shareInvite(friendCode: string): Promise<boolean> {
  const message = inviteMessage(friendCode);
  if (Platform.OS === 'web') {
    const webNavigator = typeof navigator !== 'undefined' ? navigator : undefined;
    if (!webNavigator?.share) return false;
    try {
      await webNavigator.share({ text: message });
      return true;
    } catch {
      return false;
    }
  }
  try {
    await Share.share({ message });
    return true;
  } catch {
    return false;
  }
}

/**
 * A friend code typed by a person or carried by a link, reduced to its
 * 8 characters. Empty when it cannot be a code.
 */
export function cleanFriendCode(input: string | string[] | undefined): string {
  const raw = Array.isArray(input) ? input[0] : input;
  const cleaned = (raw ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return /^[A-Z2-9]{8}$/.test(cleaned) ? cleaned : '';
}

/** Remembers an invite opened before sign-in, so it can be shown afterwards. */
let pendingInviteCode = '';

export function setPendingInvite(code: string): void {
  pendingInviteCode = code;
}

export function takePendingInvite(): string {
  const code = pendingInviteCode;
  pendingInviteCode = '';
  return code;
}
