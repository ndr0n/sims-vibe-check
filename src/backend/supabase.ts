/**
 * The real backend: talks to Supabase.
 *
 * The Supabase client is passed in and this file imports nothing
 * phone-specific, so scripts/smoke-realtime.ts and tests/db run exactly the
 * code the app ships.
 */

import type { RealtimeChannel, SupabaseClient, User } from '@supabase/supabase-js';

import { NEED_KEYS, clampLevel, levelsFromRow, type NeedKey, type NeedLevels } from '../features/needs/needs';
import { BackendError, isBackendErrorCode } from './errors';
import type {
  Backend,
  BlockedUser,
  FoundUser,
  Friend,
  FriendRequest,
  FriendRequestResult,
  InboxStatus,
  NeedsSnapshot,
  NewProfileInput,
  Profile,
  ProfileInput,
  PublicProfile,
  Relation,
  ReportReason,
  SessionUser,
  SignInProvider,
} from './types';

type Row = Record<string, unknown>;

const PROFILE_COLUMNS = 'id, username, display_name, avatar_emoji, avatar_color, friend_code';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function toPublicProfile(row: Row): PublicProfile {
  return {
    id: text(row.id),
    username: text(row.username),
    displayName: text(row.display_name),
    avatarEmoji: text(row.avatar_emoji),
    avatarColor: text(row.avatar_color),
  };
}

function toProfile(row: Row): Profile {
  return { ...toPublicProfile(row), friendCode: text(row.friend_code) };
}

function toNeedsSnapshot(row: Row, updatedAtColumn = 'updated_at', userIdColumn = 'user_id'): NeedsSnapshot {
  return {
    userId: text(row[userIdColumn]),
    levels: levelsFromRow(row as Partial<Record<NeedKey, unknown>>),
    updatedAt: text(row[updatedAtColumn]),
  };
}

function toSessionUser(user: User | null | undefined): SessionUser | null {
  if (!user) return null;
  const rawProvider = user.app_metadata?.provider;
  const provider: SignInProvider =
    rawProvider === 'apple' || rawProvider === 'google' ? rawProvider : 'email';
  return { id: user.id, email: user.email ?? null, provider };
}

export function toBackendError(error: unknown): BackendError {
  if (error instanceof BackendError) return error;
  const shaped = (error ?? {}) as { message?: unknown; code?: unknown; name?: unknown; status?: unknown };
  const message = typeof shaped.message === 'string' ? shaped.message : '';
  const code = typeof shaped.code === 'string' ? shaped.code : '';
  const name = typeof shaped.name === 'string' ? shaped.name : '';

  // Database functions raise their code as the message.
  if (isBackendErrorCode(message)) return new BackendError(message);

  if (
    name === 'AuthRetryableFetchError' ||
    name === 'FunctionsFetchError' ||
    /fetch failed|failed to fetch|network request failed|networkerror|load failed/i.test(message)
  ) {
    return new BackendError('network', message);
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return new BackendError('invalid_credentials');
  }
  if (code === 'PGRST301' || code === 'PGRST303' || shaped.status === 401 || name === 'AuthSessionMissingError') {
    return new BackendError('not_authenticated', message);
  }
  return new BackendError('unknown', message || name || 'unexpected error');
}

/** Unwraps a Supabase `{ data, error }` result, throwing a BackendError on failure. */
function unwrap<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw toBackendError(result.error);
  return result.data;
}

export interface SupabaseBackendOptions {
  /** Name of the deployed account-deletion function. */
  deleteAccountFunction?: string;
}

export function createSupabaseBackend(client: SupabaseClient, options: SupabaseBackendOptions = {}): Backend {
  const deleteAccountFunction = options.deleteAccountFunction ?? 'delete-account';

  async function attempt<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw toBackendError(error);
    }
  }

  async function requireUserId(): Promise<string> {
    const { data, error } = await client.auth.getSession();
    if (error) throw toBackendError(error);
    const id = data.session?.user.id;
    if (!id) throw new BackendError('not_authenticated');
    return id;
  }

  async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    return attempt(async () => unwrap(await client.rpc(name, args)) as T);
  }

  return {
    kind: 'supabase',

    // --- session -----------------------------------------------------------

    async getSessionUser() {
      return attempt(async () => {
        const { data, error } = await client.auth.getSession();
        if (error) throw error;
        return toSessionUser(data.session?.user);
      });
    },

    onSessionChange(listener) {
      let lastId: string | null | undefined;
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        const user = toSessionUser(session?.user);
        const id = user?.id ?? null;
        // Token refreshes fire this too; only report real changes.
        if (id === lastId) return;
        lastId = id;
        // Never call back into the client from inside its own auth callback.
        setTimeout(() => listener(user), 0);
      });
      return () => data.subscription.unsubscribe();
    },

    async signInWithPassword(email, password) {
      await attempt(async () => {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      });
    },

    async signInWithAppleIdToken(identityToken) {
      await attempt(async () => {
        const { error } = await client.auth.signInWithIdToken({ provider: 'apple', token: identityToken });
        if (error) throw error;
      });
    },

    async getOAuthSignInUrl(provider, redirectTo) {
      return attempt(async () => {
        const { data, error } = await client.auth.signInWithOAuth({
          provider,
          options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
        });
        if (error) throw error;
        if (!data.url) throw new BackendError('sign_in_failed', 'no sign-in URL returned');
        return data.url;
      });
    },

    async completeOAuthSignIn(callbackUrl) {
      await attempt(async () => {
        // Tokens arrive after "#", a one-time code after "?". Read both.
        const params = new URLSearchParams();
        const [beforeHash, hash = ''] = callbackUrl.split('#');
        const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
        for (const part of [query, hash]) {
          for (const [key, value] of new URLSearchParams(part)) params.set(key, value);
        }

        const failure = params.get('error_description') ?? params.get('error');
        if (failure) throw new BackendError('sign_in_failed', failure);

        const code = params.get('code');
        if (code) {
          const { error } = await client.auth.exchangeCodeForSession(code);
          if (error) throw error;
          return;
        }
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        if (!accessToken || !refreshToken) {
          throw new BackendError('sign_in_failed', 'the sign-in page returned no session');
        }
        const { error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (error) throw error;
      });
    },

    async signOut() {
      await attempt(async () => {
        // Nothing to do when already signed out (for example right after deleting the account).
        const { data } = await client.auth.getSession();
        if (!data.session) return;
        // 'local' always clears this device, even when the server is unreachable.
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) throw error;
      });
    },

    async deleteAccount(deleteOptions) {
      await attempt(async () => {
        const { error } = await client.functions.invoke(deleteAccountFunction, {
          body: { appleAuthorizationCode: deleteOptions?.appleAuthorizationCode ?? null },
        });
        if (error) throw error;
        // The account is gone, but this device's token stays valid until it
        // expires, so drop it right away.
        await client.auth.signOut({ scope: 'local' });
      });
    },

    // --- profile -----------------------------------------------------------

    async getMyProfile() {
      return attempt(async () => {
        const userId = await requireUserId();
        const row = unwrap(
          await client.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle(),
        ) as Row | null;
        return row ? toProfile(row) : null;
      });
    },

    async createProfile(input: NewProfileInput) {
      const row = await rpc<Row>('create_profile', {
        p_username: input.username,
        p_display_name: input.displayName,
        p_avatar_emoji: input.avatarEmoji,
        p_avatar_color: input.avatarColor,
        p_age_confirmed: input.ageConfirmed,
        p_terms_accepted: input.termsAccepted,
      });
      return toProfile(row);
    },

    async updateProfile(input: ProfileInput) {
      const row = await rpc<Row>('update_profile', {
        p_username: input.username,
        p_display_name: input.displayName,
        p_avatar_emoji: input.avatarEmoji,
        p_avatar_color: input.avatarColor,
      });
      return toProfile(row);
    },

    // --- needs -------------------------------------------------------------

    async getMyNeeds() {
      return attempt(async () => {
        const userId = await requireUserId();
        const row = unwrap(await client.from('needs').select('*').eq('user_id', userId).single()) as Row;
        return toNeedsSnapshot(row);
      });
    },

    async saveMyNeeds(patch: Partial<NeedLevels>) {
      return attempt(async () => {
        const userId = await requireUserId();
        const changes: Partial<NeedLevels> = {};
        for (const key of NEED_KEYS) {
          const value = patch[key];
          if (typeof value === 'number') changes[key] = clampLevel(value);
        }
        if (Object.keys(changes).length === 0) {
          const current = unwrap(await client.from('needs').select('*').eq('user_id', userId).single()) as Row;
          return toNeedsSnapshot(current);
        }
        const row = unwrap(
          await client.from('needs').update(changes).eq('user_id', userId).select('*').single(),
        ) as Row;
        return toNeedsSnapshot(row);
      });
    },

    // --- friends -----------------------------------------------------------

    async listFriends() {
      const rows = await rpc<Row[] | null>('list_friends');
      return (rows ?? []).map(
        (row): Friend => ({
          ...toPublicProfile(row),
          friendsSince: text(row.friends_since),
          needs: toNeedsSnapshot(row, 'needs_updated_at', 'id'),
        }),
      );
    },

    async listFriendRequests() {
      const rows = await rpc<Row[] | null>('list_friend_requests');
      return (rows ?? []).map(
        (row): FriendRequest => ({
          id: text(row.id),
          direction: row.direction === 'incoming' ? 'incoming' : 'outgoing',
          createdAt: text(row.created_at),
          user: { ...toPublicProfile(row), id: text(row.user_id) },
        }),
      );
    },

    async listBlocked() {
      const rows = await rpc<Row[] | null>('list_blocked');
      return (rows ?? []).map(
        (row): BlockedUser => ({ ...toPublicProfile(row), blockedAt: text(row.blocked_at) }),
      );
    },

    async findUser(query: string) {
      const rows = await rpc<Row[] | null>('find_user', { p_query: query });
      const row = rows?.[0];
      if (!row) return null;
      const found: FoundUser = { ...toPublicProfile(row), relation: text(row.relation) as Relation };
      return found;
    },

    async sendFriendRequest(userId: string) {
      return rpc<FriendRequestResult>('send_friend_request', { p_target: userId });
    },

    async respondToFriendRequest(requestId: string, accept: boolean) {
      await rpc('respond_friend_request', { p_request_id: requestId, p_accept: accept });
    },

    async cancelFriendRequest(requestId: string) {
      await rpc('cancel_friend_request', { p_request_id: requestId });
    },

    async removeFriend(userId: string) {
      await rpc('remove_friend', { p_friend: userId });
    },

    async blockUser(userId: string) {
      await rpc('block_user', { p_target: userId });
    },

    async unblockUser(userId: string) {
      await rpc('unblock_user', { p_target: userId });
    },

    async reportUser(userId: string, reason: ReportReason, details?: string) {
      await rpc('report_user', { p_target: userId, p_reason: reason, p_details: details ?? null });
    },

    // --- live updates ------------------------------------------------------

    subscribeInbox(userId, onEvent, onStatus) {
      let closed = false;
      let channel: RealtimeChannel | null = null;

      const payloadOf = (message: unknown): Row => {
        const payload = (message as { payload?: unknown } | null)?.payload;
        return payload && typeof payload === 'object' ? (payload as Row) : {};
      };

      const open = async () => {
        onStatus('connecting');
        try {
          // Private channels are authorised with the user's token.
          await client.realtime.setAuth();
        } catch {
          // Joining below reports the failure through the status callback.
        }
        if (closed) return;

        const joined = client
          .channel(`user:${userId}`, { config: { private: true } })
          .on('broadcast', { event: 'needs' }, (message) => {
            const payload = payloadOf(message);
            if (typeof payload.user_id === 'string' && typeof payload.updated_at === 'string') {
              onEvent({ type: 'needs', needs: toNeedsSnapshot(payload) });
            }
          })
          .on('broadcast', { event: 'profile' }, (message) => {
            const payload = payloadOf(message);
            if (typeof payload.id === 'string') {
              onEvent({ type: 'profile', profile: toPublicProfile(payload) });
            }
          })
          .on('broadcast', { event: 'friends_changed' }, () => {
            onEvent({ type: 'friends_changed' });
          });
        channel = joined;

        joined.subscribe((status) => {
          if (closed || channel !== joined) return;
          const mapped: InboxStatus = status === 'SUBSCRIBED' ? 'live' : 'offline';
          onStatus(mapped);
        });
      };

      void open();

      return () => {
        closed = true;
        const current = channel;
        channel = null;
        if (current) void client.removeChannel(current);
      };
    },
  };
}
