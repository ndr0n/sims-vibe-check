import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createDemoBackend } from '../../src/backend/demo';
import { errorCode } from '../../src/backend/errors';
import type { InboxEvent, InboxStatus, NewProfileInput, SessionUser } from '../../src/backend/types';

const PROFILE: NewProfileInput = {
  username: 'riley_01',
  displayName: 'Riley',
  avatarEmoji: '🤖',
  avatarColor: '#6C5CE7',
  ageConfirmed: true,
  termsAccepted: true,
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function signedIn(tickMs = 0) {
  const backend = createDemoBackend({ tickMs });
  await backend.signInWithPassword('any', 'thing');
  await backend.createProfile(PROFILE);
  return backend;
}

test('signing in starts a session without a profile, so onboarding is shown', async () => {
  const backend = createDemoBackend({ tickMs: 0 });
  const seen: (SessionUser | null)[] = [];
  backend.onSessionChange((user) => seen.push(user));
  assert.equal(await backend.getSessionUser(), null);
  await backend.signInWithPassword('any', 'thing');
  assert.ok(await backend.getSessionUser());
  assert.equal(seen.length, 1);
  assert.equal(await backend.getMyProfile(), null);
});

test('onboarding applies the same rules as the real server', async () => {
  const backend = createDemoBackend({ tickMs: 0 });
  await backend.signInWithPassword('any', 'thing');
  const refusal = async (change: Partial<NewProfileInput>) => {
    try {
      await backend.createProfile({ ...PROFILE, ...change });
      return 'accepted';
    } catch (error) {
      return errorCode(error);
    }
  };
  assert.equal(await refusal({ ageConfirmed: false }), 'age_not_confirmed');
  assert.equal(await refusal({ termsAccepted: false }), 'terms_not_accepted');
  assert.equal(await refusal({ username: 'No Spaces' }), 'invalid_username');
  assert.equal(await refusal({ displayName: '   ' }), 'invalid_display_name');
  assert.equal(await refusal({ avatarEmoji: '💀' }), 'invalid_avatar');
  assert.equal(await refusal({ username: 'admin' }), 'name_not_allowed');
  assert.equal(await refusal({ username: 'maya' }), 'username_taken');
  assert.equal(await refusal({}), 'accepted');
  assert.equal(await refusal({}), 'profile_exists');
});

test('the demo starts with six friends and one incoming request', async () => {
  const backend = await signedIn();
  const friends = await backend.listFriends();
  assert.equal(friends.length, 6);
  for (const friend of friends) assert.equal(Object.keys(friend.needs.levels).length, 8);
  const requests = await backend.listFriendRequests();
  assert.deepEqual(
    requests.map((request) => `${request.direction}:${request.user.username}`),
    ['incoming:noor'],
  );
  await backend.respondToFriendRequest(requests[0].id, true);
  assert.equal((await backend.listFriends()).length, 7);
  assert.equal((await backend.listFriendRequests()).length, 0);
});

test('saving needs returns the full, clamped result with a new timestamp', async () => {
  const backend = await signedIn();
  const before = await backend.getMyNeeds();
  await sleep(5);
  const after = await backend.saveMyNeeds({ hunger: 150, fun: 12 });
  assert.equal(after.levels.hunger, 100);
  assert.equal(after.levels.fun, 12);
  assert.equal(after.levels.energy, before.levels.energy);
  assert.ok(Date.parse(after.updatedAt) > Date.parse(before.updatedAt));
});

test('finding people reports how you are related', async () => {
  const backend = await signedIn();
  assert.equal((await backend.findUser('@Riley_01'))?.relation, 'self');
  assert.equal((await backend.findUser('demq-2345'))?.relation, 'self');
  assert.equal((await backend.findUser('maya'))?.relation, 'friend');
  assert.equal((await backend.findUser('noor'))?.relation, 'request_received');
  assert.equal((await backend.findUser('sam'))?.relation, 'none');
  assert.equal(await backend.findUser('nobody_here'), null);
});

test('blocking removes a friend and unblocking does not bring the friendship back', async () => {
  const backend = await signedIn();
  const maya = (await backend.listFriends()).find((friend) => friend.username === 'maya');
  assert.ok(maya);
  await backend.blockUser(maya.id);
  assert.ok(!(await backend.listFriends()).some((friend) => friend.id === maya.id));
  assert.deepEqual(
    (await backend.listBlocked()).map((entry) => entry.username),
    ['maya'],
  );
  assert.equal((await backend.findUser('maya'))?.relation, 'blocked');
  await backend.unblockUser(maya.id);
  assert.equal((await backend.listBlocked()).length, 0);
  assert.equal((await backend.findUser('maya'))?.relation, 'none');
});

test('simulated friends send live updates through the inbox', async () => {
  const backend = await signedIn(20);
  const events: InboxEvent[] = [];
  const statuses: InboxStatus[] = [];
  const unsubscribe = backend.subscribeInbox(
    'demo-me',
    (event) => events.push(event),
    (status) => statuses.push(status),
  );
  await sleep(400);
  unsubscribe();
  assert.deepEqual(statuses, ['connecting', 'live']);
  const needsEvents = events.filter((event) => event.type === 'needs');
  assert.ok(needsEvents.length >= 3, `${needsEvents.length} updates`);
  const friendIds = new Set((await backend.listFriends()).map((friend) => friend.id));
  for (const event of needsEvents) {
    if (event.type === 'needs') assert.ok(friendIds.has(event.needs.userId));
  }
  const countAfterStop = events.length;
  await sleep(100);
  assert.equal(events.length, countAfterStop, 'nothing arrives after unsubscribing');
});

test('deleting the account signs out and resets the demo', async () => {
  const backend = await signedIn();
  await backend.saveMyNeeds({ hunger: 3 });
  await backend.deleteAccount();
  assert.equal(await backend.getSessionUser(), null);
  await backend.signInWithPassword('any', 'thing');
  assert.equal(await backend.getMyProfile(), null);
});
