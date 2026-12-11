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

test('the function itself refuses every caller who is not a signed-in user', async () => {
  // The platform's own token check is switched off for this function
  // (supabase/config.jsonc and the deploy command), so these refusals come
  // from the function's code: the same and only check that runs when deployed.
  const bystander = await createTestUser('del_safe');
  const { url, publishableKey } = stackConfig();
  const endpoint = `${url}/functions/v1/delete-account`;
  // A body naming someone else must be ignored: identity comes from the token only.
  const body = JSON.stringify({ userId: bystander.id, user_id: bystander.id });

  const attempts: Record<string, string | null> = {
    'no token at all': null,
    'a made-up token': 'not-a-real-token',
    'the public app key used as a token': publishableKey,
    // Correctly signed, but belongs to no user (the well-known local "anon" key).
    'a signed token that is not a user':
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0',
  };
  for (const [label, token] of Object.entries(attempts)) {
    const headers: Record<string, string> = { apikey: publishableKey, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(endpoint, { method: 'POST', headers, body });
    assert.equal(response.status, 401, label);
    assert.deepEqual(await response.json(), { error: 'not_authenticated' }, `${label}: refused by the function's own check`);
  }

  const wrongMethod = await fetch(endpoint, { method: 'GET', headers: { apikey: publishableKey } });
  assert.equal(wrongMethod.status, 405);

  assert.ok((await bystander.backend.getMyProfile()) !== null, 'the bystander is untouched');
});
