/**
 * Everything the app needs from a server, as one interface.
 *
 * Two implementations exist:
 *   - supabase.ts — the real one
 *   - demo.ts     — in-memory, with simulated friends (EXPO_PUBLIC_DEMO=1)
 *
 * No React Native imports here or in supabase.ts, so the test scripts can run
 * the same code the app ships.
 */

import type { NeedLevels } from '../features/needs/needs';

export interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  avatarEmoji: string;
  avatarColor: string;
}

export interface Profile extends PublicProfile {
  friendCode: string;
}

export interface ProfileInput {
  username: string;
  displayName: string;
  avatarEmoji: string;
  avatarColor: string;
}

export interface NewProfileInput extends ProfileInput {
  ageConfirmed: boolean;
  termsAccepted: boolean;
}

export interface NeedsSnapshot {
  userId: string;
  levels: NeedLevels;
  /** ISO timestamp set by the server. */
  updatedAt: string;
}

export interface Friend extends PublicProfile {
  friendsSince: string;
  needs: NeedsSnapshot;
}

export type Relation = 'self' | 'friend' | 'request_sent' | 'request_received' | 'blocked' | 'none';

export interface FoundUser extends PublicProfile {
  relation: Relation;
}

export interface FriendRequest {
  id: string;
  direction: 'incoming' | 'outgoing';
  createdAt: string;
  user: PublicProfile;
}

export interface BlockedUser extends PublicProfile {
  blockedAt: string;
}

export const REPORT_REASONS = ['offensive_name', 'harassment', 'impersonation', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export type SignInProvider = 'apple' | 'google' | 'email' | 'demo';

export interface SessionUser {
  id: string;
  email: string | null;
  provider: SignInProvider;
}

/** A live message on the signed-in user's private channel. */
export type InboxEvent =
  | { type: 'needs'; needs: NeedsSnapshot }
  | { type: 'profile'; profile: PublicProfile }
  | { type: 'friends_changed' };

export type InboxStatus = 'connecting' | 'live' | 'offline';

export type FriendRequestResult = 'requested' | 'accepted' | 'already_friends';

export interface Backend {
  readonly kind: 'supabase' | 'demo';

  // --- session -------------------------------------------------------------
  getSessionUser(): Promise<SessionUser | null>;
  /** Calls back on sign-in, sign-out and account switches. Returns an unsubscribe function. */
  onSessionChange(listener: (user: SessionUser | null) => void): () => void;
  signInWithPassword(email: string, password: string): Promise<void>;
  /** Native Sign in with Apple: pass the identity token Apple returned. */
  signInWithAppleIdToken(identityToken: string): Promise<void>;
  /** Browser sign-in, step 1: the URL to open. */
  getOAuthSignInUrl(provider: 'google', redirectTo: string): Promise<string>;
  /** Browser sign-in, step 2: finish with the URL the browser came back to. */
  completeOAuthSignIn(callbackUrl: string): Promise<void>;
  signOut(): Promise<void>;
  /** Permanently deletes the account and all its data, then signs out. */
  deleteAccount(options?: { appleAuthorizationCode?: string }): Promise<void>;

  // --- profile -------------------------------------------------------------
  getMyProfile(): Promise<Profile | null>;
  createProfile(input: NewProfileInput): Promise<Profile>;
  updateProfile(input: ProfileInput): Promise<Profile>;

  // --- needs ---------------------------------------------------------------
  getMyNeeds(): Promise<NeedsSnapshot>;
  /** Saves only the needs given; returns the full, server-stamped result. */
  saveMyNeeds(patch: Partial<NeedLevels>): Promise<NeedsSnapshot>;

  // --- friends -------------------------------------------------------------
  listFriends(): Promise<Friend[]>;
  listFriendRequests(): Promise<FriendRequest[]>;
  listBlocked(): Promise<BlockedUser[]>;
  /** Exact username or friend code. Null when nobody matches. */
  findUser(query: string): Promise<FoundUser | null>;
  sendFriendRequest(userId: string): Promise<FriendRequestResult>;
  respondToFriendRequest(requestId: string, accept: boolean): Promise<void>;
  cancelFriendRequest(requestId: string): Promise<void>;
  removeFriend(userId: string): Promise<void>;
  blockUser(userId: string): Promise<void>;
  unblockUser(userId: string): Promise<void>;
  reportUser(userId: string, reason: ReportReason, details?: string): Promise<void>;

  // --- live updates --------------------------------------------------------
  /**
   * Joins the user's private channel. Delivery is best effort: callers must
   * also refetch when the status becomes 'live' and on a slow timer.
   * Returns an unsubscribe function.
   */
  subscribeInbox(
    userId: string,
    onEvent: (event: InboxEvent) => void,
    onStatus: (status: InboxStatus) => void,
  ): () => void;
}
