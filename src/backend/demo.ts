/**
 * Demo backend: everything in memory, with simulated friends whose needs
 * drift every few seconds. Nothing leaves the device and nothing is kept
 * after a restart.
 *
 * Used when EXPO_PUBLIC_DEMO=1 (or in development before a server is set up),
 * so the whole app can be tried, and screenshotted, without any account.
 */

import { NEED_KEYS, clampLevel, defaultLevels, type NeedKey, type NeedLevels } from '../features/needs/needs';
import { AVATAR_EMOJIS, USERNAME_PATTERN, DISPLAY_NAME_MAX } from '../features/profile/avatars';
import { BackendError } from './errors';
import type {
  Backend,
  BlockedUser,
  FoundUser,
  Friend,
  FriendRequest,
  InboxEvent,
  InboxStatus,
  NeedsSnapshot,
  Profile,
  ProfileInput,
  PublicProfile,
  SessionUser,
} from './types';

const ME = 'demo-me';
const LATENCY_MS = 120;

export interface DemoBackendOptions {
  /** How often a simulated friend changes a need. 0 turns the simulation off. */
  tickMs?: number;
  /** Replace Math.random (tests). */
  random?: () => number;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function person(id: string, username: string, displayName: string, avatarEmoji: string, avatarColor: string): PublicProfile {
  return { id, username, displayName, avatarEmoji, avatarColor };
}

function levels(values: [number, number, number, number, number, number, number, number]): NeedLevels {
  const result = defaultLevels();
  NEED_KEYS.forEach((key, index) => {
    result[key] = values[index];
  });
  return result;
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export function createDemoBackend(options: DemoBackendOptions = {}): Backend {
  const tickMs = options.tickMs ?? 2600;
  const random = options.random ?? Math.random;

  let sessionUser: SessionUser | null = null;
  let profile: Profile | null = null;
  let myNeeds: NeedsSnapshot = { userId: ME, levels: defaultLevels(), updatedAt: new Date().toISOString() };
  let friends: Friend[] = [];
  let requests: FriendRequest[] = [];
  let blocked: BlockedUser[] = [];
  let strangers: PublicProfile[] = [];
  let requestCounter = 0;

  const sessionListeners = new Set<(user: SessionUser | null) => void>();
  const inboxListeners = new Set<(event: InboxEvent) => void>();
  let ticker: ReturnType<typeof setInterval> | null = null;

  function seed(): void {
    const friend = (
      who: PublicProfile,
      values: [number, number, number, number, number, number, number, number],
      updatedMinutesAgo: number,
      friendsForDays: number,
    ): Friend => ({
      ...who,
      friendsSince: minutesAgo(friendsForDays * 24 * 60),
      needs: { userId: who.id, levels: levels(values), updatedAt: minutesAgo(updatedMinutesAgo) },
    });

    friends = [
      friend(person('demo-aiko', 'aiko', 'Aiko', '🦊', '#E17055'), [82, 64, 91, 77, 88, 70, 85, 74], 2, 120),
      friend(person('demo-jonas', 'jonas_k', 'Jonas', '🎧', '#0984E3'), [35, 18, 52, 40, 61, 55, 33, 47], 14, 64),
      friend(person('demo-leo', 'leo', 'Leo', '🦁', '#FDCB6E'), [66, 71, 24, 12, 80, 62, 58, 69], 47, 30),
      friend(person('demo-maya', 'maya', 'Maya', '🌻', '#00B894'), [93, 88, 79, 95, 90, 84, 92, 87], 5, 200),
      friend(person('demo-priya', 'priya_s', 'Priya', '🦋', '#E84393'), [48, 57, 63, 71, 44, 9, 66, 52], 1, 12),
      friend(person('demo-tomas', 'tomas', 'Tomás', '🐙', '#6C5CE7'), [21, 44, 38, 56, 73, 67, 41, 15], 190, 400),
    ];
    requests = [
      {
        id: 'demo-request-1',
        direction: 'incoming',
        createdAt: minutesAgo(26),
        user: person('demo-noor', 'noor', 'Noor', '🐧', '#00CEC9'),
      },
    ];
    strangers = [
      person('demo-sam', 'sam', 'Sam Rivera', '🤠', '#D63031'),
      person('demo-luna', 'luna_p', 'Luna', '🌈', '#A29BFE'),
    ];
    blocked = [];
    myNeeds = {
      userId: ME,
      levels: levels([72, 55, 64, 81, 90, 68, 77, 59]),
      updatedAt: new Date().toISOString(),
    };
  }

  function emit(event: InboxEvent): void {
    for (const listener of [...inboxListeners]) listener(event);
  }

  function setSession(user: SessionUser | null): void {
    sessionUser = user;
    for (const listener of [...sessionListeners]) listener(user);
  }

  function requireSession(): void {
    if (!sessionUser) throw new BackendError('not_authenticated');
  }

  function requireProfile(): Profile {
    requireSession();
    if (!profile) throw new BackendError('no_profile');
    return profile;
  }

  function validate(input: ProfileInput): ProfileInput {
    const username = input.username.trim().toLowerCase();
    const displayName = input.displayName.trim();
    if (!USERNAME_PATTERN.test(username)) throw new BackendError('invalid_username');
    if (displayName.length < 1 || displayName.length > DISPLAY_NAME_MAX) throw new BackendError('invalid_display_name');
    if (!(AVATAR_EMOJIS as readonly string[]).includes(input.avatarEmoji)) throw new BackendError('invalid_avatar');
    if (['admin', 'support', 'moderator'].includes(username)) throw new BackendError('name_not_allowed');
    const taken = [...friends, ...strangers, ...requests.map((request) => request.user)].some(
      (other) => other.username === username,
    );
    if (taken) throw new BackendError('username_taken');
    return { username, displayName, avatarEmoji: input.avatarEmoji, avatarColor: input.avatarColor };
  }

  /** A simulated friend's needs drift a little. */
  function tick(): void {
    if (friends.length === 0) return;
    const index = Math.floor(random() * friends.length);
    const friend = friends[index];
    const changed = { ...friend.needs.levels };
    const howMany = 1 + Math.floor(random() * 2);
    for (let count = 0; count < howMany; count += 1) {
      const key: NeedKey = NEED_KEYS[Math.floor(random() * NEED_KEYS.length)];
      const delta = Math.round((random() - 0.45) * 36);
      changed[key] = clampLevel(changed[key] + delta);
    }
    const needs: NeedsSnapshot = { userId: friend.id, levels: changed, updatedAt: new Date().toISOString() };
    friends = friends.map((entry, position) => (position === index ? { ...entry, needs } : entry));
    emit({ type: 'needs', needs });
  }

  function signIn(provider: SessionUser['provider']): void {
    seed();
    profile = null;
    setSession({ id: ME, email: 'you@example.com', provider });
  }

  seed();

  return {
    kind: 'demo',

    async getSessionUser() {
      return sessionUser;
    },

    onSessionChange(listener) {
      sessionListeners.add(listener);
      return () => {
        sessionListeners.delete(listener);
      };
    },

    async signInWithPassword() {
      await pause(LATENCY_MS);
      signIn('demo');
    },

    async signInWithAppleIdToken() {
      await pause(LATENCY_MS);
      signIn('demo');
    },

    async getOAuthSignInUrl() {
      throw new BackendError('not_configured');
    },

    async completeOAuthSignIn() {
      throw new BackendError('not_configured');
    },

    async signOut() {
      profile = null;
      setSession(null);
    },

    async deleteAccount() {
      await pause(LATENCY_MS);
      profile = null;
      seed();
      setSession(null);
    },

    async getMyProfile() {
      await pause(LATENCY_MS);
      requireSession();
      return profile;
    },

    async createProfile(input) {
      await pause(LATENCY_MS);
      requireSession();
      if (!input.ageConfirmed) throw new BackendError('age_not_confirmed');
      if (!input.termsAccepted) throw new BackendError('terms_not_accepted');
      if (profile) throw new BackendError('profile_exists');
      profile = { id: ME, ...validate(input), friendCode: 'DEMQ2345' };
      return profile;
    },

    async updateProfile(input) {
      await pause(LATENCY_MS);
      const current = requireProfile();
      profile = { ...current, ...validate(input) };
      emit({ type: 'profile', profile });
      return profile;
    },

    async getMyNeeds() {
      await pause(LATENCY_MS);
      requireProfile();
      return myNeeds;
    },

    async saveMyNeeds(patch) {
      await pause(LATENCY_MS);
      requireProfile();
      const next = { ...myNeeds.levels };
      let changed = false;
      for (const key of NEED_KEYS) {
        const value = patch[key];
        if (typeof value === 'number' && clampLevel(value) !== next[key]) {
          next[key] = clampLevel(value);
          changed = true;
        }
      }
      if (changed) myNeeds = { userId: ME, levels: next, updatedAt: new Date().toISOString() };
      return myNeeds;
    },

    async listFriends() {
      await pause(LATENCY_MS);
      requireProfile();
      return friends;
    },

    async listFriendRequests() {
      await pause(LATENCY_MS);
      requireProfile();
      return requests;
    },

    async listBlocked() {
      await pause(LATENCY_MS);
      requireProfile();
      return blocked;
    },

    async findUser(query) {
      await pause(LATENCY_MS);
      const me = requireProfile();
      const cleaned = query.trim().replace(/^@/, '').toLowerCase();
      if (!cleaned) return null;
      const asCode = cleaned.replace(/[^a-z0-9]/g, '').toUpperCase();
      const found = (who: PublicProfile, relation: FoundUser['relation']): FoundUser => ({ ...who, relation });

      if (cleaned === me.username || asCode === me.friendCode) return found(me, 'self');
      const friend = friends.find((entry) => entry.username === cleaned);
      if (friend) {
        const { id, username, displayName, avatarEmoji, avatarColor } = friend;
        return found({ id, username, displayName, avatarEmoji, avatarColor }, 'friend');
      }
      const request = requests.find((entry) => entry.user.username === cleaned);
      if (request) return found(request.user, request.direction === 'incoming' ? 'request_received' : 'request_sent');
      const blockedEntry = blocked.find((entry) => entry.username === cleaned);
      if (blockedEntry) return found(blockedEntry, 'blocked');
      const stranger = strangers.find((entry) => entry.username === cleaned || (entry.id === 'demo-sam' && asCode === 'SAMR2345'));
      return stranger ? found(stranger, 'none') : null;
    },

    async sendFriendRequest(userId) {
      await pause(LATENCY_MS);
      requireProfile();
      if (userId === ME) throw new BackendError('cannot_friend_self');
      if (friends.some((friend) => friend.id === userId)) return 'already_friends';
      if (blocked.some((entry) => entry.id === userId)) throw new BackendError('blocked_by_you');

      const incoming = requests.find((request) => request.direction === 'incoming' && request.user.id === userId);
      if (incoming) {
        await this.respondToFriendRequest(incoming.id, true);
        return 'accepted';
      }
      if (requests.some((request) => request.user.id === userId)) return 'requested';

      const stranger = strangers.find((entry) => entry.id === userId);
      if (!stranger) throw new BackendError('user_not_found');
      requestCounter += 1;
      const request: FriendRequest = {
        id: `demo-request-out-${requestCounter}`,
        direction: 'outgoing',
        createdAt: new Date().toISOString(),
        user: stranger,
      };
      requests = [request, ...requests];
      emit({ type: 'friends_changed' });

      // The simulated person accepts a moment later.
      setTimeout(() => {
        if (!requests.some((entry) => entry.id === request.id)) return;
        requests = requests.filter((entry) => entry.id !== request.id);
        strangers = strangers.filter((entry) => entry.id !== stranger.id);
        friends = [
          ...friends,
          {
            ...stranger,
            friendsSince: new Date().toISOString(),
            needs: {
              userId: stranger.id,
              levels: levels([58, 76, 83, 49, 67, 72, 61, 80]),
              updatedAt: new Date().toISOString(),
            },
          },
        ];
        emit({ type: 'friends_changed' });
      }, 2500);
      return 'requested';
    },

    async respondToFriendRequest(requestId, accept) {
      await pause(LATENCY_MS);
      requireProfile();
      const request = requests.find((entry) => entry.id === requestId && entry.direction === 'incoming');
      if (!request) throw new BackendError('request_not_found');
      requests = requests.filter((entry) => entry.id !== requestId);
      if (accept) {
        friends = [
          ...friends,
          {
            ...request.user,
            friendsSince: new Date().toISOString(),
            needs: {
              userId: request.user.id,
              levels: levels([74, 39, 68, 86, 79, 81, 57, 63]),
              updatedAt: minutesAgo(8),
            },
          },
        ];
      }
      emit({ type: 'friends_changed' });
    },

    async cancelFriendRequest(requestId) {
      await pause(LATENCY_MS);
      requireProfile();
      if (!requests.some((entry) => entry.id === requestId && entry.direction === 'outgoing')) {
        throw new BackendError('request_not_found');
      }
      requests = requests.filter((entry) => entry.id !== requestId);
      emit({ type: 'friends_changed' });
    },

    async removeFriend(userId) {
      await pause(LATENCY_MS);
      requireProfile();
      friends = friends.filter((friend) => friend.id !== userId);
      emit({ type: 'friends_changed' });
    },

    async blockUser(userId) {
      await pause(LATENCY_MS);
      requireProfile();
      if (userId === ME) throw new BackendError('cannot_block_self');
      const known: PublicProfile | undefined =
        friends.find((friend) => friend.id === userId) ??
        requests.find((request) => request.user.id === userId)?.user ??
        strangers.find((entry) => entry.id === userId);
      if (!known) throw new BackendError('user_not_found');
      const { id, username, displayName, avatarEmoji, avatarColor } = known;
      friends = friends.filter((friend) => friend.id !== userId);
      requests = requests.filter((request) => request.user.id !== userId);
      strangers = strangers.filter((entry) => entry.id !== userId);
      blocked = [{ id, username, displayName, avatarEmoji, avatarColor, blockedAt: new Date().toISOString() }, ...blocked];
      emit({ type: 'friends_changed' });
    },

    async unblockUser(userId) {
      await pause(LATENCY_MS);
      requireProfile();
      const entry = blocked.find((candidate) => candidate.id === userId);
      blocked = blocked.filter((candidate) => candidate.id !== userId);
      if (entry) {
        const { id, username, displayName, avatarEmoji, avatarColor } = entry;
        strangers = [...strangers, { id, username, displayName, avatarEmoji, avatarColor }];
      }
    },

    async reportUser(userId) {
      await pause(LATENCY_MS);
      requireProfile();
      if (userId === ME) throw new BackendError('cannot_report_self');
    },

    subscribeInbox(_userId, onEvent, onStatus) {
      inboxListeners.add(onEvent);
      onStatus('connecting');
      const becomeLive = setTimeout(() => onStatus('live' satisfies InboxStatus), 200);
      if (tickMs > 0 && !ticker) ticker = setInterval(tick, tickMs);
      return () => {
        clearTimeout(becomeLive);
        inboxListeners.delete(onEvent);
        if (inboxListeners.size === 0 && ticker) {
          clearInterval(ticker);
          ticker = null;
        }
      };
    },
  };
}
