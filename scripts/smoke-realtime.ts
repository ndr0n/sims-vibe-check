/**
 * Live-sync smoke test.
 *
 * Signs in four throwaway users and drives the app's own backend module
 * against a real Supabase stack, checking the one thing the app exists for:
 * a friend sees your needs change within seconds, and nobody else does.
 *
 *   A = the person changing their needs
 *   B = A's friend
 *   C = a stranger
 *   D = someone A has blocked
 *
 * Run:  npm run smoke            (local stack)
 *       SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… SUPABASE_SECRET_KEY=… npm run smoke
 */

import type { InboxEvent, InboxStatus, NeedsSnapshot } from '../src/backend/types';
import { befriend, cleanup, createTestUser, sleep, stackConfig, type TestUser } from '../tests/helpers/stack';

const DELIVERY_DEADLINE_MS = 2000;
const QUIET_WINDOW_MS = 2500;

interface Listener {
  events: InboxEvent[];
  status: InboxStatus;
  stop: () => void;
}

function listen(user: TestUser): Listener {
  const listener: Listener = { events: [], status: 'connecting', stop: () => undefined };
  listener.stop = user.backend.subscribeInbox(
    user.id,
    (event) => listener.events.push(event),
    (status) => {
      listener.status = status;
    },
  );
  return listener;
}

async function waitUntil(condition: () => boolean, timeoutMs: number): Promise<boolean> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (condition()) return true;
    await sleep(25);
  }
  return condition();
}

function needsEventsFrom(listener: Listener, userId: string): NeedsSnapshot[] {
  return listener.events.flatMap((event) =>
    event.type === 'needs' && event.needs.userId === userId ? [event.needs] : [],
  );
}

const results: { name: string; ok: boolean; detail: string }[] = [];

function check(name: string, ok: boolean, detail = ''): void {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function main(): Promise<void> {
  console.log(`Stack: ${stackConfig().url}\n`);

  const [a, b, c, d] = await Promise.all([
    createTestUser('smoke_a'),
    createTestUser('smoke_b'),
    createTestUser('smoke_c'),
    createTestUser('smoke_d'),
  ]);

  await befriend(a, b);
  // D was A's friend, then A blocked them: the strictest "must not leak" case.
  await befriend(a, d);
  await a.backend.blockUser(d.id);

  const inboxA = listen(a);
  const inboxB = listen(b);
  const inboxC = listen(c);
  const inboxD = listen(d);
  const everyone = [inboxA, inboxB, inboxC, inboxD];

  const allLive = await waitUntil(() => everyone.every((inbox) => inbox.status === 'live'), 10000);
  check('all four private channels join', allLive, everyone.map((inbox) => inbox.status).join(', '));
  if (!allLive) return;

  // A user must not be able to join someone else's channel.
  let intruderStatus: InboxStatus = 'connecting';
  const stopIntruder = c.backend.subscribeInbox(a.id, () => undefined, (status) => {
    intruderStatus = status;
  });
  await waitUntil(() => intruderStatus === 'offline', 5000);
  check("a stranger cannot join someone else's channel", (intruderStatus as InboxStatus) !== 'live', intruderStatus);
  stopIntruder();

  // --- 1. A saves; friend B receives ---------------------------------------
  everyone.forEach((inbox) => (inbox.events.length = 0));
  await sleep(500); // stay clear of the server's burst guard after account setup
  const sentAt = Date.now();
  const saved = await a.backend.saveMyNeeds({ hunger: 12, fun: 88 });
  const arrived = await waitUntil(() => needsEventsFrom(inboxB, a.id).length > 0, DELIVERY_DEADLINE_MS);
  const latency = Date.now() - sentAt;
  const received = needsEventsFrom(inboxB, a.id)[0];
  check(`friend receives the update within ${DELIVERY_DEADLINE_MS} ms`, arrived, `${latency} ms`);
  check(
    'the update carries the saved levels and timestamp',
    !!received &&
      received.levels.hunger === 12 &&
      received.levels.fun === 88 &&
      received.updatedAt === saved.updatedAt,
    received ? `hunger=${received.levels.hunger} fun=${received.levels.fun}` : 'nothing received',
  );
  const echoed = await waitUntil(() => needsEventsFrom(inboxA, a.id).length > 0, DELIVERY_DEADLINE_MS);
  check("the sender's other devices receive it too", echoed);

  // --- 2. Stranger and blocked user receive nothing and cannot read ----------
  await sleep(QUIET_WINDOW_MS);
  check('a stranger receives nothing', needsEventsFrom(inboxC, a.id).length === 0);
  check('a blocked ex-friend receives nothing', needsEventsFrom(inboxD, a.id).length === 0);

  for (const [label, outsider] of [
    ['stranger', c],
    ['blocked ex-friend', d],
  ] as const) {
    const needsRows = await outsider.client.from('needs').select('*').eq('user_id', a.id);
    const profileRows = await outsider.client.from('profiles').select('*').eq('id', a.id);
    check(
      `a ${label} cannot read the needs or profile rows`,
      !needsRows.error && needsRows.data?.length === 0 && !profileRows.error && profileRows.data?.length === 0,
      `needs rows: ${needsRows.data?.length ?? 'error'}, profile rows: ${profileRows.data?.length ?? 'error'}`,
    );
  }
  const friendRead = await b.client.from('needs').select('hunger').eq('user_id', a.id);
  check('the friend can read the needs row', friendRead.data?.length === 1 && friendRead.data[0].hunger === 12);

  // --- 3. Friend's own change flows the other way ----------------------------
  inboxA.events.length = 0;
  await b.backend.saveMyNeeds({ social: 5 });
  const reverse = await waitUntil(() => needsEventsFrom(inboxA, b.id).length > 0, DELIVERY_DEADLINE_MS);
  check('updates flow in both directions', reverse);

  // --- 4. Unfriending stops delivery on an already-open channel --------------
  inboxB.events.length = 0;
  await a.backend.removeFriend(b.id);
  const toldToRefetch = await waitUntil(
    () => inboxB.events.some((event) => event.type === 'friends_changed'),
    DELIVERY_DEADLINE_MS,
  );
  check('the removed friend is told their friend list changed', toldToRefetch);

  inboxB.events.length = 0;
  await sleep(600);
  await a.backend.saveMyNeeds({ hunger: 99 });
  await sleep(QUIET_WINDOW_MS);
  check('after unfriending, the open channel receives nothing more', needsEventsFrom(inboxB, a.id).length === 0);
  const afterUnfriend = await b.client.from('needs').select('*').eq('user_id', a.id);
  check('after unfriending, the row can no longer be read', afterUnfriend.data?.length === 0);

  everyone.forEach((inbox) => inbox.stop());
}

async function run(): Promise<void> {
  let exitCode = 0;
  try {
    await main();
  } catch (error) {
    exitCode = 1;
    console.error('\nSmoke test crashed:', error);
  } finally {
    await cleanup();
  }

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0 || results.length === 0) exitCode = 1;
  process.exit(exitCode);
}

void run();
