/**
 * Account deletion, end to end: the app's backend module calls the deployed
 * delete-account function with a real user session.
 *
 * Run: npm run test:db
 */

import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { adminClient, anonymousClient, befriend, cleanup, createTestUser, forgetUser, stackConfig } from '../helpers/stack';

after(async () => {
  await cleanup();
});

test('a user can delete their own account from the app', async () => {
  const leaver = await createTestUser('del_me');
  const friend = await createTestUser('del_friend');
  await befriend(leaver, friend);

  await leaver.backend.deleteAccount();
  forgetUser(leaver.id);

  // Gone from the auth system and from every table.
  const lookup = await adminClient().auth.admin.getUserById(leaver.id);
  assert.equal(lookup.data.user, null);
  assert.equal((await adminClient().from('profiles').select('id').eq('id', leaver.id)).data?.length, 0);
  assert.equal((await friend.backend.listFriends()).length, 0);

  // This device is signed out…
  assert.equal(await leaver.backend.getSessionUser(), null);

  // …and the old credentials no longer work.
  const retry = anonymousClient();
  const signIn = await retry.auth.signInWithPassword({ email: leaver.email, password: leaver.password });
  assert.ok(signIn.error, 'signing in to a deleted account must fail');
});

test('the function refuses callers without a valid session', async () => {
  const bystander = await createTestUser('del_safe');
  const { url, publishableKey } = stackConfig();
  const endpoint = `${url}/functions/v1/delete-account`;

  const noToken = await fetch(endpoint, { method: 'POST', headers: { apikey: publishableKey } });
  assert.equal(noToken.status, 401);

  const badToken = await fetch(endpoint, {
    method: 'POST',
    headers: { apikey: publishableKey, Authorization: 'Bearer not-a-real-token', 'Content-Type': 'application/json' },
    // A body naming someone else must be ignored: identity comes from the token only.
    body: JSON.stringify({ userId: bystander.id, user_id: bystander.id }),
  });
  assert.equal(badToken.status, 401);

  const wrongMethod = await fetch(endpoint, { method: 'GET', headers: { apikey: publishableKey } });
  assert.ok(wrongMethod.status === 405 || wrongMethod.status === 401);

  assert.ok((await bystander.backend.getMyProfile()) !== null, 'the bystander is untouched');
});
