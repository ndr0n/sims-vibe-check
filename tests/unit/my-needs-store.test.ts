import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { NeedsSnapshot } from '../../src/backend/types';
import { MyNeedsStore } from '../../src/features/needs/myNeedsStore';
import { defaultLevels, type NeedLevels } from '../../src/features/needs/needs';

function snapshot(at: string, change: Partial<NeedLevels> = {}): NeedsSnapshot {
  return { userId: 'me', levels: { ...defaultLevels(), ...change }, updatedAt: at };
}

async function settle() {
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
}

/** A store whose saves are answered by hand. */
function setup() {
  const calls: { patch: Partial<NeedLevels>; answer: (result: NeedsSnapshot) => void; fail: (error: Error) => void }[] = [];
  const store = new MyNeedsStore(
    (patch) =>
      new Promise<NeedsSnapshot>((resolve, reject) => {
        calls.push({ patch, answer: resolve, fail: reject });
      }),
    {
      minIntervalMs: 0,
      // Saves that are due now run at once; retries (which wait) never run in these tests.
      setTimer: (callback, delayMs) => {
        if (delayMs === 0) queueMicrotask(callback);
      },
      clearTimer: () => {},
    },
  );
  return { store, calls };
}

test('starts unloaded with every need at 50, then takes the server values', () => {
  const { store } = setup();
  assert.equal(store.getState().loaded, false);
  assert.equal(store.getState().levels.hunger, 50);
  store.applyRemote(snapshot('2026-12-11T10:00:00Z', { hunger: 80 }));
  assert.equal(store.getState().loaded, true);
  assert.equal(store.getState().levels.hunger, 80);
});

test('an edit shows at once and is then saved', async () => {
  const { store, calls } = setup();
  store.applyRemote(snapshot('2026-12-11T10:00:00Z'));
  let notified = 0;
  store.subscribe(() => {
    notified += 1;
  });
  store.commit('fun', 90);
  assert.equal(store.getState().levels.fun, 90);
  assert.ok(notified > 0);
  await settle();
  assert.deepEqual(calls[0].patch, { fun: 90 });
  assert.equal(store.getState().saveStatus, 'saving');
  calls[0].answer(snapshot('2026-12-11T10:00:05Z', { fun: 90 }));
  await settle();
  assert.equal(store.getState().saveStatus, 'idle');
  assert.equal(store.getState().updatedAt, '2026-12-11T10:00:05Z');
});

test('values out of range are clamped before showing and saving', async () => {
  const { store, calls } = setup();
  store.applyRemote(snapshot('2026-12-11T10:00:00Z'));
  store.commit('energy', 250);
  assert.equal(store.getState().levels.energy, 100);
  await settle();
  assert.deepEqual(calls[0].patch, { energy: 100 });
});

test('a live update from another device does not overwrite an unsaved edit', async () => {
  const { store, calls } = setup();
  store.applyRemote(snapshot('2026-12-11T10:00:00Z'));
  store.commit('hunger', 20);
  await settle();
  // While that save is on its way, the other device's change arrives.
  store.applyRemote(snapshot('2026-12-11T10:00:03Z', { hunger: 70, social: 10 }));
  assert.equal(store.getState().levels.hunger, 20, 'the need being saved keeps the local value');
  assert.equal(store.getState().levels.social, 10, 'other needs follow the server');
  calls[0].answer(snapshot('2026-12-11T10:00:04Z', { hunger: 20, social: 10 }));
  await settle();
  assert.equal(store.getState().levels.hunger, 20);
});

test('a bar being dragged is not moved by server updates', () => {
  const { store } = setup();
  store.applyRemote(snapshot('2026-12-11T10:00:00Z'));
  store.preview('comfort', 33);
  store.applyRemote(snapshot('2026-12-11T10:00:02Z', { comfort: 90, bladder: 5 }));
  assert.equal(store.getState().levels.comfort, 33);
  assert.equal(store.getState().levels.bladder, 5);
});

test('server data older than what is shown is ignored', () => {
  const { store } = setup();
  store.applyRemote(snapshot('2026-12-11T10:00:10Z', { hygiene: 60 }));
  store.applyRemote(snapshot('2026-12-11T10:00:05Z', { hygiene: 5 }));
  assert.equal(store.getState().levels.hygiene, 60);
  store.applyRemote(snapshot('2026-12-11T10:00:10Z', { hygiene: 7 }));
  assert.equal(store.getState().levels.hygiene, 60, 'the same timestamp again changes nothing');
});

test('a failed save keeps the edit on screen and reports the error', async () => {
  const { store, calls } = setup();
  store.applyRemote(snapshot('2026-12-11T10:00:00Z'));
  store.commit('fun', 15);
  await settle();
  calls[0].fail(new Error('offline'));
  await settle();
  assert.equal(store.getState().levels.fun, 15);
  assert.equal(store.getState().saveStatus, 'error');
  store.dispose();
});
