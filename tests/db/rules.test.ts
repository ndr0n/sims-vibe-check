/**
 * Friendship and privacy rules, tested through the real API as real signed-in
 * users (so grants, row level security and the SQL functions are all in play).
 *
 * Run: npm run test:db   (needs the local stack: npm run db:start)
 */

import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';

import { BackendError } from '../../src/backend/errors';
import { AVATAR_COLORS, AVATAR_EMOJIS } from '../../src/features/profile/avatars';
import {
  adminClient,
  anonymousClient,
  befriend,
  cleanup,
  createSignedInUser,
  createTestUser,
  forgetUser,
  hasDirectSql,
  sleep,
  sql,
} from '../helpers/stack';

after(async () => {
  await cleanup();
});

async function rejectsWith(work: Promise<unknown>, code: string): Promise<void> {
  await assert.rejects(work, (error: unknown) => {
    assert.ok(error instanceof BackendError, `expected a BackendError, got ${String(error)}`);
    assert.equal(error.code, code);
    return true;
  });
}

const validProfile = {
  displayName: 'Valid Name',
  avatarEmoji: AVATAR_EMOJIS[3],
  avatarColor: AVATAR_COLORS[2],
  ageConfirmed: true,
  termsAccepted: true,
};

describe('onboarding', () => {
  test('rejects bad usernames, banned words, unknown avatars and missing confirmations', async () => {
    const user = await createSignedInUser('onboard');
    const unique = `ok_${Date.now().toString(36)}`;

    await rejectsWith(user.backend.createProfile({ ...validProfile, username: 'ab' }), 'invalid_username');
    await rejectsWith(user.backend.createProfile({ ...validProfile, username: 'has space' }), 'invalid_username');
    await rejectsWith(user.backend.createProfile({ ...validProfile, username: 'admin' }), 'name_not_allowed');
    await rejectsWith(
      user.backend.createProfile({ ...validProfile, username: `x_sh1t_${unique}`.slice(0, 20) }),
      'name_not_allowed',
    );
    await rejectsWith(
      user.backend.createProfile({ ...validProfile, username: unique, displayName: 'F.u.c.k you' }),
      'name_not_allowed',
    );
    await rejectsWith(
      user.backend.createProfile({ ...validProfile, username: unique, displayName: '' }),
      'invalid_display_name',
    );
    await rejectsWith(
      user.backend.createProfile({ ...validProfile, username: unique, avatarEmoji: 'lol' }),
      'invalid_avatar',
    );
    await rejectsWith(
      user.backend.createProfile({ ...validProfile, username: unique, ageConfirmed: false }),
      'age_not_confirmed',
    );
    await rejectsWith(
      user.backend.createProfile({ ...validProfile, username: unique, termsAccepted: false }),
      'terms_not_accepted',
    );

    assert.equal(await user.backend.getMyProfile(), null);

    const profile = await user.backend.createProfile({ ...validProfile, username: `  ${unique.toUpperCase()} ` });
    assert.equal(profile.username, unique, 'usernames are trimmed and lowercased');
    assert.match(profile.friendCode, /^[A-Z2-9]{8}$/);
    assert.deepEqual((await user.backend.getMyNeeds()).levels.hunger, 50);

    await rejectsWith(user.backend.createProfile({ ...validProfile, username: `${unique}2` }), 'profile_exists');

    const second = await createSignedInUser('onboard2');
    await rejectsWith(second.backend.createProfile({ ...validProfile, username: unique }), 'username_taken');
  });

  test('innocent names that merely contain a short banned word are allowed', async () => {
    const user = await createSignedInUser('scunthorpe');
    const profile = await user.backend.createProfile({
      ...validProfile,
      username: `bass_${Date.now().toString(36)}`,
      displayName: 'Cassandra Dickens',
    });
    assert.equal(profile.displayName, 'Cassandra Dickens');
  });

  test('someone who has not finished onboarding cannot use friend features', async () => {
    const lurker = await createSignedInUser('lurker');
    const target = await createTestUser('target');
    await rejectsWith(lurker.backend.sendFriendRequest(target.id), 'no_profile');
    await rejectsWith(lurker.backend.findUser(target.profile.username), 'no_profile');
  });

  test('the avatar list in the app matches the list the database accepts', async (t) => {
    if (!hasDirectSql()) return t.skip('needs direct SQL access');
    const [row] = await sql<{ emojis: string[] }>('select private.avatar_emojis() as emojis');
    assert.deepEqual(row.emojis, [...AVATAR_EMOJIS]);
  });
});

describe('profile updates', () => {
  test('a user can rename themselves, within the same rules', async () => {
    const user = await createTestUser('rename');
    const other = await createTestUser('rename_o');
    const updated = await user.backend.updateProfile({
      username: user.profile.username,
      displayName: 'New Name',
      avatarEmoji: AVATAR_EMOJIS[5],
      avatarColor: AVATAR_COLORS[4],
    });
    assert.equal(updated.displayName, 'New Name');
    assert.equal(updated.friendCode, user.profile.friendCode, 'the friend code never changes');

    await rejectsWith(
      user.backend.updateProfile({ ...validProfile, username: other.profile.username }),
      'username_taken',
    );
    await rejectsWith(
      user.backend.updateProfile({ ...validProfile, username: user.profile.username, displayName: 'moderator' }),
      'name_not_allowed',
    );
  });
});

describe('finding people', () => {
  test('finds by username, @username and friend code, and reports the relation', async () => {
    const me = await createTestUser('finder');
    const them = await createTestUser('found');

    assert.equal((await me.backend.findUser(them.profile.username))?.id, them.id);
    assert.equal((await me.backend.findUser(`@${them.profile.username.toUpperCase()}`))?.id, them.id);
    const code = them.profile.friendCode;
    assert.equal((await me.backend.findUser(`${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase()))?.id, them.id);

    assert.equal((await me.backend.findUser(them.profile.username))?.relation, 'none');
    assert.equal((await me.backend.findUser(me.profile.username))?.relation, 'self');
    assert.equal(await me.backend.findUser('nobody_has_this_name'), null);
    assert.equal(await me.backend.findUser('   '), null);

    await me.backend.sendFriendRequest(them.id);
    assert.equal((await me.backend.findUser(them.profile.username))?.relation, 'request_sent');
    assert.equal((await them.backend.findUser(me.profile.username))?.relation, 'request_received');
  });
});

describe('friend requests', () => {
  test('request, accept, and both sides see each other', async () => {
    const a = await createTestUser('req_a');
    const b = await createTestUser('req_b');

    assert.equal(await a.backend.sendFriendRequest(b.id), 'requested');
    assert.equal(await a.backend.sendFriendRequest(b.id), 'requested', 'asking twice is harmless');

    // Not friends yet: no access to needs.
    const early = await a.client.from('needs').select('*').eq('user_id', b.id);
    assert.equal(early.data?.length, 0);

    const outgoing = await a.backend.listFriendRequests();
    assert.equal(outgoing.length, 1);
    assert.equal(outgoing[0].direction, 'outgoing');
    assert.equal(outgoing[0].user.username, b.profile.username);

    const incoming = await b.backend.listFriendRequests();
    assert.equal(incoming.length, 1);
    assert.equal(incoming[0].direction, 'incoming');
    assert.equal(incoming[0].user.id, a.id);

    await b.backend.respondToFriendRequest(incoming[0].id, true);

    const friendsOfA = await a.backend.listFriends();
    const friendsOfB = await b.backend.listFriends();
    assert.deepEqual(friendsOfA.map((friend) => friend.id), [b.id]);
    assert.deepEqual(friendsOfB.map((friend) => friend.id), [a.id]);
    assert.equal(friendsOfA[0].needs.userId, b.id);
    assert.equal(friendsOfA[0].needs.levels.energy, 50);
    assert.equal((await a.backend.listFriendRequests()).length, 0);
    assert.equal(await a.backend.sendFriendRequest(b.id), 'already_friends');
    assert.equal((await a.backend.findUser(b.profile.username))?.relation, 'friend');
  });

  test('two people who ask each other become friends straight away', async () => {
    const a = await createTestUser('mutual_a');
    const b = await createTestUser('mutual_b');
    assert.equal(await a.backend.sendFriendRequest(b.id), 'requested');
    assert.equal(await b.backend.sendFriendRequest(a.id), 'accepted');
    assert.equal((await a.backend.listFriends()).length, 1);
    assert.equal((await b.backend.listFriends()).length, 1);
    assert.equal((await a.backend.listFriendRequests()).length, 0);
    assert.equal((await b.backend.listFriendRequests()).length, 0);
  });

  test('decline and cancel remove the request without making friends', async () => {
    const a = await createTestUser('decl_a');
    const b = await createTestUser('decl_b');

    await a.backend.sendFriendRequest(b.id);
    const [incoming] = await b.backend.listFriendRequests();
    await b.backend.respondToFriendRequest(incoming.id, false);
    assert.equal((await a.backend.listFriendRequests()).length, 0);
    assert.equal((await a.backend.listFriends()).length, 0);

    await a.backend.sendFriendRequest(b.id);
    const [outgoing] = await a.backend.listFriendRequests();
    await rejectsWith(b.backend.cancelFriendRequest(outgoing.id), 'request_not_found');
    await rejectsWith(a.backend.respondToFriendRequest(outgoing.id, true), 'request_not_found');
    await a.backend.cancelFriendRequest(outgoing.id);
    assert.equal((await b.backend.listFriendRequests()).length, 0);
  });

  test('you cannot befriend yourself or someone who does not exist', async () => {
    const a = await createTestUser('self_a');
    await rejectsWith(a.backend.sendFriendRequest(a.id), 'cannot_friend_self');
    await rejectsWith(a.backend.sendFriendRequest('00000000-0000-4000-8000-000000000000'), 'user_not_found');
  });

  test('removing a friend ends access on both sides', async () => {
    const a = await createTestUser('rm_a');
    const b = await createTestUser('rm_b');
    await befriend(a, b);
    await b.backend.removeFriend(a.id);
    assert.equal((await a.backend.listFriends()).length, 0);
    assert.equal((await b.backend.listFriends()).length, 0);
    assert.equal((await a.client.from('needs').select('*').eq('user_id', b.id)).data?.length, 0);
    assert.equal((await a.client.from('profiles').select('*').eq('id', b.id)).data?.length, 0);
  });

  test('the friend limit holds for both sides', async (t) => {
    if (!hasDirectSql()) return t.skip('needs direct SQL access');
    const full = await createTestUser('full');
    const newcomer = await createTestUser('newcomer');

    // Give `full` 100 friends directly in the database.
    await sql(
      `with new_users as (
         insert into auth.users (id, aud, role, email)
         select gen_random_uuid(), 'authenticated', 'authenticated',
                'filler-' || g || '-' || $1::text || '@example.test'
         from generate_series(1, 100) g
         returning id
       ), new_profiles as (
         insert into public.profiles (id, username, display_name, avatar_emoji, avatar_color, friend_code)
         select id,
                'filler_' || substr(replace(id::text, '-', ''), 1, 12),
                'Filler', '🙂', '#6C5CE7',
                private.generate_friend_code()
         from new_users
         returning id
       ), new_needs as (
         insert into public.needs (user_id) select id from new_profiles
       )
       insert into public.friendships (user_id, friend_id)
       select $1::uuid, id from new_profiles
       union all
       select id, $1::uuid from new_profiles`,
      [full.id],
    );
    t.after(async () => {
      await sql(`delete from auth.users where email like 'filler-%-' || $1::text || '@example.test'`, [full.id]);
    });

    assert.equal((await full.backend.listFriends()).length, 100);

    // `full` cannot ask for more…
    await rejectsWith(full.backend.sendFriendRequest(newcomer.id), 'friend_limit_reached');

    // …and nobody can complete a friendship with them.
    assert.equal(await newcomer.backend.sendFriendRequest(full.id), 'requested');
    const [incoming] = await full.backend.listFriendRequests();
    await rejectsWith(full.backend.respondToFriendRequest(incoming.id, true), 'friend_limit_reached');
    assert.equal((await newcomer.backend.listFriends()).length, 0);

    // The other direction reports that *they* are full.
    await sql('delete from public.friend_requests where from_user = $1', [newcomer.id]);
    await sql('insert into public.friend_requests (from_user, to_user) values ($1, $2)', [full.id, newcomer.id]);
    const [fromFull] = await newcomer.backend.listFriendRequests();
    await rejectsWith(newcomer.backend.respondToFriendRequest(fromFull.id, true), 'their_friend_limit_reached');
  });
});

describe('blocking', () => {
  test('blocking ends the friendship and hides the blocker completely', async () => {
    const blocker = await createTestUser('blocker');
    const blocked = await createTestUser('blocked');
    await befriend(blocker, blocked);

    await blocker.backend.blockUser(blocked.id);

    assert.equal((await blocker.backend.listFriends()).length, 0);
    assert.equal((await blocked.backend.listFriends()).length, 0);

    // The blocked person cannot find, read or contact the blocker.
    assert.equal(await blocked.backend.findUser(blocker.profile.username), null);
    assert.equal(await blocked.backend.findUser(blocker.profile.friendCode), null);
    await rejectsWith(blocked.backend.sendFriendRequest(blocker.id), 'user_not_found');
    assert.equal((await blocked.client.from('needs').select('*').eq('user_id', blocker.id)).data?.length, 0);
    assert.equal((await blocked.client.from('profiles').select('*').eq('id', blocker.id)).data?.length, 0);
    assert.equal((await blocked.client.from('blocks').select('*')).data?.length, 0, 'blocks are invisible to the blocked');

    // The blocker sees them in their blocked list and must unblock first.
    const list = await blocker.backend.listBlocked();
    assert.deepEqual(list.map((entry) => entry.id), [blocked.id]);
    assert.equal((await blocker.backend.findUser(blocked.profile.username))?.relation, 'blocked');
    await rejectsWith(blocker.backend.sendFriendRequest(blocked.id), 'blocked_by_you');

    await blocker.backend.unblockUser(blocked.id);
    assert.equal((await blocker.backend.listBlocked()).length, 0);
    assert.equal(await blocked.backend.sendFriendRequest(blocker.id), 'requested');
  });

  test('blocking clears pending requests in both directions', async () => {
    const a = await createTestUser('blk_a');
    const b = await createTestUser('blk_b');
    await b.backend.sendFriendRequest(a.id);
    await a.backend.blockUser(b.id);
    assert.equal((await a.backend.listFriendRequests()).length, 0);
    assert.equal((await b.backend.listFriendRequests()).length, 0);
    await rejectsWith(a.backend.blockUser(a.id), 'cannot_block_self');
  });
});

describe('needs', () => {
  test('saving changes only the given needs, clamps values and stamps the time', async () => {
    const user = await createTestUser('needs');
    const before = await user.backend.getMyNeeds();
    await sleep(450);
    const saved = await user.backend.saveMyNeeds({ hunger: 7, fun: 250, energy: -5 });
    assert.equal(saved.levels.hunger, 7);
    assert.equal(saved.levels.fun, 100);
    assert.equal(saved.levels.energy, 0);
    assert.equal(saved.levels.social, 50);
    assert.ok(Date.parse(saved.updatedAt) > Date.parse(before.updatedAt));

    // Saving the same values again is a no-op and keeps the timestamp.
    const again = await user.backend.saveMyNeeds({ hunger: 7 });
    assert.equal(again.updatedAt, saved.updatedAt);
  });

  test('bursts of saves are refused by the server', async () => {
    const user = await createTestUser('burst');
    await sleep(450);
    await user.backend.saveMyNeeds({ hunger: 10 });
    await rejectsWith(user.backend.saveMyNeeds({ hunger: 20 }), 'rate_limited');
    await sleep(450);
    assert.equal((await user.backend.saveMyNeeds({ hunger: 30 })).levels.hunger, 30);
  });

  test("nobody can change another person's needs, even a friend", async () => {
    const a = await createTestUser('own_a');
    const b = await createTestUser('own_b');
    await befriend(a, b);
    await sleep(450);
    const attempt = await a.client.from('needs').update({ hunger: 1 }).eq('user_id', b.id).select('*');
    assert.equal(attempt.data?.length ?? 0, 0);
    assert.equal((await b.backend.getMyNeeds()).levels.hunger, 50);
  });
});

describe('direct table access', () => {
  test('clients cannot write tables directly or read moderation data', async () => {
    const a = await createTestUser('direct_a');
    const b = await createTestUser('direct_b');

    const insertFriendship = await a.client.from('friendships').insert({ user_id: a.id, friend_id: b.id });
    assert.ok(insertFriendship.error, 'inserting a friendship directly must fail');

    const insertRequest = await a.client.from('friend_requests').insert({ from_user: b.id, to_user: a.id });
    assert.ok(insertRequest.error, 'inserting a request directly must fail');

    const renameDirectly = await a.client.from('profiles').update({ display_name: 'Hacked' }).eq('id', a.id);
    assert.ok(renameDirectly.error, 'updating a profile directly must fail');

    const stampDirectly = await a.client.from('needs').update({ updated_at: '2000-01-01T00:00:00Z' }).eq('user_id', a.id);
    assert.ok(stampDirectly.error, 'changing the timestamp directly must fail');

    const deleteNeeds = await a.client.from('needs').delete().eq('user_id', a.id);
    assert.ok(deleteNeeds.error, 'deleting needs directly must fail');

    const readReports = await a.client.from('reports').select('*');
    assert.ok(readReports.error, 'reading reports must fail');
  });

  test('without a session nothing is readable or callable', async () => {
    const target = await createTestUser('anon_target');
    const anonymous = anonymousClient();
    for (const table of ['profiles', 'needs', 'friendships', 'friend_requests', 'blocks', 'reports']) {
      const result = await anonymous.from(table).select('*');
      assert.ok(result.error || result.data?.length === 0, `${table} must not be readable anonymously`);
    }
    const lookup = await anonymous.rpc('find_user', { p_query: target.profile.username });
    assert.ok(lookup.error, 'find_user must not be callable anonymously');
    const friends = await anonymous.rpc('list_friends');
    assert.ok(friends.error || (friends.data as unknown[]).length === 0);
  });
});

describe('reports', () => {
  test('a report is stored with a copy of the reported names', async () => {
    const reporter = await createTestUser('reporter');
    const reported = await createTestUser('reported');

    await reporter.backend.reportUser(reported.id, 'offensive_name', '  rude name  ');
    await rejectsWith(reporter.backend.reportUser(reporter.id, 'spam'), 'cannot_report_self');
    await rejectsWith(
      reporter.backend.reportUser(reported.id, 'not_a_reason' as never),
      'invalid_report',
    );

    const stored = await adminClient().from('reports').select('*').eq('reporter_id', reporter.id);
    assert.equal(stored.data?.length, 1);
    assert.equal(stored.data?.[0].reported_username, reported.profile.username);
    assert.equal(stored.data?.[0].details, 'rude name');
  });
});

describe('account deletion', () => {
  test("deleting an account removes all of that person's data", async () => {
    const leaver = await createTestUser('leaver');
    const friend = await createTestUser('stayer');
    const pending = await createTestUser('pending');
    await befriend(leaver, friend);
    await pending.backend.sendFriendRequest(leaver.id);
    await friend.backend.reportUser(leaver.id, 'other');

    const deleted = await adminClient().auth.admin.deleteUser(leaver.id);
    assert.equal(deleted.error, null);
    forgetUser(leaver.id);

    assert.equal((await friend.backend.listFriends()).length, 0);
    assert.equal((await pending.backend.listFriendRequests()).length, 0);
    const admin = adminClient();
    assert.equal((await admin.from('profiles').select('id').eq('id', leaver.id)).data?.length, 0);
    assert.equal((await admin.from('needs').select('user_id').eq('user_id', leaver.id)).data?.length, 0);
    // The report survives (with the names copied in) so moderation history is kept.
    const reports = await admin.from('reports').select('reported_id, reported_username').eq('reporter_id', friend.id);
    assert.equal(reports.data?.length, 1);
    assert.equal(reports.data?.[0].reported_id, null);
    assert.equal(reports.data?.[0].reported_username, leaver.profile.username);
  });
});
