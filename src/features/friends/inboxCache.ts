/**
 * Pure helpers that fold live events into the cached friends list.
 * Each returns the same array when nothing changed, so React can skip work.
 */

import type { Friend, NeedsSnapshot, PublicProfile } from '../../backend/types';
import { isNewer } from '../needs/needs';

export interface ApplyResult {
  friends: Friend[];
  /** False when the event was about someone not in the list (the list is stale: refetch). */
  known: boolean;
}

export function applyNeedsToFriends(friends: Friend[], snapshot: NeedsSnapshot): ApplyResult {
  const index = friends.findIndex((friend) => friend.id === snapshot.userId);
  if (index < 0) return { friends, known: false };
  const current = friends[index];
  if (!isNewer(snapshot.updatedAt, current.needs.updatedAt)) return { friends, known: true };
  const next = friends.slice();
  next[index] = { ...current, needs: snapshot };
  return { friends: next, known: true };
}

export function applyProfileToFriends(friends: Friend[], profile: PublicProfile): ApplyResult {
  const index = friends.findIndex((friend) => friend.id === profile.id);
  if (index < 0) return { friends, known: false };
  const current = friends[index];
  if (
    current.username === profile.username &&
    current.displayName === profile.displayName &&
    current.avatarEmoji === profile.avatarEmoji &&
    current.avatarColor === profile.avatarColor
  ) {
    return { friends, known: true };
  }
  const next = friends.slice();
  next[index] = { ...current, ...profile };
  return { friends: next, known: true };
}

export function sortFriends(friends: Friend[]): Friend[] {
  return friends
    .slice()
    .sort(
      (a, b) =>
        a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }) ||
        a.username.localeCompare(b.username),
    );
}
