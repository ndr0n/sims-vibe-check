import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SaveQueue, type SaveStatus } from '../../src/features/needs/saveQueue';

/** A clock and timers the test moves by hand. */
function fakeTime() {
  let now = 0;
  let nextId = 1;
  const timers = new Map<number, { at: number; callback: () => void }>();
  return {
    now: () => now,
    setTimer: (callback: () => void, delayMs: number) => {
      const id = nextId++;
      timers.set(id, { at: now + delayMs, callback });
      return id;
    },
    clearTimer: (handle: unknown) => {
      timers.delete(handle as number);
    },
    /** Moves time forward, running due timers in order and letting promises settle. */
    async advance(ms: number) {
      const end = now + ms;
      for (;;) {
        // Finished saves may set new timers, so let them finish before looking.
        await settle();
        const due = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = Math.max(now, due[1].at);
        due[1].callback();
      }
      now = end;
    },
    pendingTimers: () => timers.size,
  };
}

async function settle() {
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
}

type Patch = Partial<Record<'a' | 'b', number>>;

function setup(saveImpl?: (patch: Patch) => Promise<void>) {
  const time = fakeTime();
  const saved: Patch[] = [];
  const statuses: SaveStatus[] = [];
  const queue = new SaveQueue<'a' | 'b'>({
    save: async (patch) => {
      saved.push({ ...patch });
      await saveImpl?.(patch);
    },
    onStatusChange: (status) => statuses.push(status),
    now: time.now,
    setTimer: time.setTimer,
    clearTimer: time.clearTimer,
  });
  return { time, saved, statuses, queue };
}

test('the first edit is saved straight away', async () => {
  const { time, saved, statuses, queue } = setup();
  queue.commit({ a: 10 });
  await time.advance(0);
  assert.deepEqual(saved, [{ a: 10 }]);
  assert.deepEqual(statuses, ['pending', 'saving', 'idle']);
  assert.equal(queue.status, 'idle');
});

test('edits made in quick succession are merged into at most one save per second', async () => {
  const { time, saved, queue } = setup();
  queue.commit({ a: 10 });
  await time.advance(0);
  queue.commit({ a: 20 });
  queue.commit({ b: 5 });
  queue.commit({ a: 30 });
  await time.advance(999);
  assert.deepEqual(saved, [{ a: 10 }], 'nothing more is sent inside the same second');
  await time.advance(1);
  assert.deepEqual(saved, [{ a: 10 }, { a: 30, b: 5 }], 'then only the latest value of each need');
});

test('an edit made while a save is on its way waits and is sent afterwards', async () => {
  let release: () => void = () => {};
  const { time, saved, queue } = setup(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  queue.commit({ a: 1 });
  await time.advance(0);
  queue.commit({ a: 2 });
  assert.deepEqual(queue.dirtyKeys(), ['a']);
  await time.advance(5000);
  assert.equal(saved.length, 1, 'never two saves at once');
  release();
  await time.advance(1000);
  assert.deepEqual(saved, [{ a: 1 }, { a: 2 }]);
});

test('a failed save is retried with growing pauses, and newer edits win', async () => {
  let failing = true;
  const { time, saved, statuses, queue } = setup(async () => {
    if (failing) throw new Error('offline');
  });
  queue.commit({ a: 1, b: 1 });
  await time.advance(0);
  assert.equal(queue.status, 'error');
  assert.deepEqual(queue.dirtyKeys().sort(), ['a', 'b'], 'the failed values are still waiting');

  queue.commit({ a: 2 });
  await time.advance(1999);
  assert.equal(saved.length, 1, 'first retry waits 2 seconds');
  await time.advance(1);
  assert.deepEqual(saved[1], { a: 2, b: 1 }, 'the retry carries the newer edit');

  await time.advance(3999);
  assert.equal(saved.length, 2, 'second retry waits 4 seconds');
  failing = false;
  await time.advance(1);
  assert.equal(saved.length, 3);
  assert.equal(queue.status, 'idle');
  assert.deepEqual(queue.dirtyKeys(), []);
  assert.ok(statuses.includes('error'));
});

test('retry pauses stop growing at 30 seconds', async () => {
  const { time, saved, queue } = setup(async () => {
    throw new Error('offline');
  });
  queue.commit({ a: 1 });
  await time.advance(0);
  await time.advance(2000 + 4000 + 8000 + 16000 + 30000);
  const attemptsSoFar = saved.length;
  assert.equal(attemptsSoFar, 6);
  await time.advance(29_999);
  assert.equal(saved.length, attemptsSoFar);
  await time.advance(1);
  assert.equal(saved.length, attemptsSoFar + 1);
});

test('flushNow sends a waiting edit immediately', async () => {
  const { time, saved, queue } = setup();
  queue.commit({ a: 1 });
  await time.advance(0);
  queue.commit({ a: 2 });
  await queue.flushNow();
  assert.deepEqual(saved, [{ a: 1 }, { a: 2 }]);
  assert.equal(time.pendingTimers(), 0);
});

test('nothing is sent after dispose', async () => {
  const { time, saved, queue } = setup();
  queue.commit({ a: 1 });
  queue.dispose();
  await time.advance(10_000);
  queue.commit({ a: 2 });
  await time.advance(10_000);
  assert.deepEqual(saved, []);
});
