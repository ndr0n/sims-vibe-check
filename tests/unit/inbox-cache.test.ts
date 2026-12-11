import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Friend } from '../../src/backend/types';
import { applyNeedsToFriends, applyProfileToFriends, sortFriends } from '../../src/features/friends/inboxCache';
import { defaultLevels } from '../../src/features/needs/needs';

function friend(id: string, displayName: string, updatedAt = '2026-12-11T10:00:00Z'): Friend {
  return {
    id,
    username: id,
    displayName,
    avatarEmoji: '🙂',
    avatarColor: '#6C5CE7',
    friendsSince: '2026-12-01T00:00:00Z',
    needs: { userId: id, levels: defaultLevels(), updatedAt },
  };
}

test('a newer live update replaces that friend’s needs only', () => {
  const friends = [friend('ana', 'Ana'), friend('ben', 'Ben')];
  const result = applyNeedsToFriends(friends, {
    userId: 'ben',
    levels: { ...defaultLevels(), fun: 5 },
    updatedAt: '2026-12-11T10:00:01Z',
  });
  assert.equal(result.known, true);
  assert.notEqual(result.friends, friends);
  assert.equal(result.friends[1].needs.levels.fun, 5);
  assert.equal(result.friends[0], friends[0], 'other friends are untouched');
});

test('an update that arrives late (older than what is shown) is ignored', () => {
  const friends = [friend('ana', 'Ana', '2026-12-11T10:00:10Z')];
  const result = applyNeedsToFriends(friends, {
    userId: 'ana',
    levels: { ...defaultLevels(), fun: 5 },
    updatedAt: '2026-12-11T10:00:09Z',
  });
  assert.equal(result.friends, friends, 'the very same list, so the screen does not redraw');
  assert.equal(result.known, true);
});

test('an update about someone not in the list says so (the list needs refetching)', () => {
  const friends = [friend('ana', 'Ana')];
  const result = applyNeedsToFriends(friends, { userId: 'zed', levels: defaultLevels(), updatedAt: '2026-12-11T11:00:00Z' });
  assert.equal(result.known, false);
  assert.equal(result.friends, friends);
});

test('a profile change updates the name and avatar, keeping the needs', () => {
  const friends = [friend('ana', 'Ana')];
  const result = applyProfileToFriends(friends, {
    id: 'ana',
    username: 'ana_new',
    displayName: 'Ana B',
    avatarEmoji: '🦊',
    avatarColor: '#00B894',
  });
  assert.equal(result.friends[0].displayName, 'Ana B');
  assert.equal(result.friends[0].username, 'ana_new');
  assert.equal(result.friends[0].needs, friends[0].needs);

  const unchanged = applyProfileToFriends(result.friends, {
    id: 'ana',
    username: 'ana_new',
    displayName: 'Ana B',
    avatarEmoji: '🦊',
    avatarColor: '#00B894',
  });
  assert.equal(unchanged.friends, result.friends);
});

test('friends are listed by name, ignoring upper and lower case', () => {
  const sorted = sortFriends([friend('c', 'zoe'), friend('a', 'Ben'), friend('b', 'ana'), friend('d', 'Ben')]);
  assert.deepEqual(
    sorted.map((entry) => `${entry.displayName}:${entry.id}`),
    ['ana:b', 'Ben:a', 'Ben:d', 'zoe:c'],
  );
});
