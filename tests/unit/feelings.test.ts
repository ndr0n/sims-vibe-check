import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HIGH_LEVEL, LOW_LEVEL, THOUGHT_LEVEL, feelingsOf, hintFor, thoughtOf } from '../../src/features/needs/feelings';
import { NEED_KEYS, defaultLevels, needDefinition, type NeedLevels } from '../../src/features/needs/needs';

function all(level: number): NeedLevels {
  const levels = defaultLevels();
  for (const key of NEED_KEYS) levels[key] = level;
  return levels;
}

test('a need gets a note only when it is very low or very high', () => {
  const energy = needDefinition('energy');
  assert.equal(hintFor(energy, 0), 'Exhausted');
  assert.equal(hintFor(energy, LOW_LEVEL), 'Exhausted');
  assert.equal(hintFor(energy, LOW_LEVEL + 1), null);
  assert.equal(hintFor(energy, 50), null);
  assert.equal(hintFor(energy, HIGH_LEVEL - 1), null);
  assert.equal(hintFor(energy, HIGH_LEVEL), 'Wide awake');
  assert.equal(hintFor(energy, 100), 'Wide awake');
});

test('middling levels give no feelings at all', () => {
  assert.deepEqual(feelingsOf(all(50)), []);
  assert.deepEqual(feelingsOf(all(LOW_LEVEL + 1)), []);
  assert.deepEqual(feelingsOf(all(HIGH_LEVEL - 1)), []);
});

test('feelings list the low needs first, emptiest first, then the high ones, fullest first', () => {
  const levels = all(50);
  levels.hunger = 90;
  levels.energy = 15;
  levels.fun = 5;
  levels.social = 100;
  assert.deepEqual(
    feelingsOf(levels).map((feeling) => `${feeling.tone}:${feeling.key}:${feeling.text}`),
    ['low:fun:Bored stiff', 'low:energy:Exhausted', 'high:social:Connected', 'high:hunger:Well fed'],
  );
  assert.equal(feelingsOf(all(0)).length, 8);
  assert.ok(feelingsOf(all(100)).every((feeling) => feeling.tone === 'high'));
});

test('the thought is the lowest need, once it is low enough to matter', () => {
  assert.equal(thoughtOf(all(100)), null);
  assert.equal(thoughtOf(all(THOUGHT_LEVEL + 1)), null);

  const levels = all(70);
  levels.bladder = THOUGHT_LEVEL;
  assert.equal(thoughtOf(levels), 'bladder');
  levels.comfort = 10;
  assert.equal(thoughtOf(levels), 'comfort');

  // A tie goes to the need that comes first in the list.
  assert.equal(thoughtOf(all(0)), NEED_KEYS[0]);
});

test('every mood tier has its own caption', async () => {
  const { vibeOf } = await import('../../src/features/needs/vibe');
  const captions = [100, 70, 50, 30, 0].map((level) => vibeOf(all(level)).caption);
  assert.equal(new Set(captions).size, 5);
  for (const caption of captions) assert.ok(caption.length > 0);
});
