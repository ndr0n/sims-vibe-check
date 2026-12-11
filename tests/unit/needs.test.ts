import assert from 'node:assert/strict';
import { test } from 'node:test';

import { levelColor } from '../../src/features/needs/levelColor';
import { NEED_KEYS, NEEDS, clampLevel, defaultLevels, isNewer, levelsFromRow, type NeedLevels } from '../../src/features/needs/needs';
import { vibeOf } from '../../src/features/needs/vibe';

function all(level: number): NeedLevels {
  const levels = defaultLevels();
  for (const key of NEED_KEYS) levels[key] = level;
  return levels;
}

test('there are eight needs, each with a label and hints', () => {
  assert.equal(NEED_KEYS.length, 8);
  assert.deepEqual(
    NEEDS.map((need) => need.key),
    [...NEED_KEYS],
  );
  for (const need of NEEDS) {
    assert.ok(need.label.length > 0);
    assert.ok(need.lowHint.length > 0);
    assert.ok(need.highHint.length > 0);
  }
});

test('levels are whole numbers kept between 0 and 100', () => {
  assert.equal(clampLevel(-5), 0);
  assert.equal(clampLevel(140), 100);
  assert.equal(clampLevel(49.6), 50);
  assert.equal(clampLevel(Number.NaN), 50);
  assert.equal(clampLevel(Number.POSITIVE_INFINITY), 50);
});

test('a database row becomes levels, ignoring anything unexpected', () => {
  const row: Record<string, unknown> = { hunger: 10, energy: 200, fun: 'lots', user_id: 'x' };
  const levels = levelsFromRow(row);
  assert.equal(levels.hunger, 10);
  assert.equal(levels.energy, 100);
  assert.equal(levels.fun, 50);
  assert.equal(Object.keys(levels).length, 8);
});

test('isNewer compares server timestamps strictly', () => {
  assert.equal(isNewer('2026-12-11T10:00:01.000Z', '2026-12-11T10:00:00.000Z'), true);
  assert.equal(isNewer('2026-12-11T10:00:00.000Z', '2026-12-11T10:00:00.000Z'), false);
  assert.equal(isNewer('2026-12-11T09:59:59.000Z', '2026-12-11T10:00:00.000Z'), false);
  assert.equal(isNewer('2026-12-11T10:00:00.000Z', null), true);
  // Same instant written with different precision and offset.
  assert.equal(isNewer('2026-12-11T10:00:00.5+00:00', '2026-12-11T10:00:00.500Z'), false);
});

test('the vibe score falls into the right tier', () => {
  assert.deepEqual(
    [100, 85, 84, 68, 67, 48, 47, 28, 27, 0].map((level) => vibeOf(all(level)).tier),
    ['thriving', 'thriving', 'good', 'good', 'okay', 'okay', 'low', 'low', 'critical', 'critical'],
  );
  assert.equal(vibeOf(all(100)).label, 'Thriving');
  assert.equal(vibeOf(all(0)).label, 'Send help');
});

test('one empty need drags the vibe down more than an average would', () => {
  const levels = all(100);
  levels.energy = 0;
  const vibe = vibeOf(levels);
  assert.equal(vibe.lowest, 'energy');
  // Average is 87.5, but the score is 0.6 × 87.5 + 0.4 × 0 = 52.5.
  assert.equal(vibe.score, 53);
  assert.equal(vibe.tier, 'okay');
});

test('bar colours run from red through amber to green', () => {
  assert.equal(levelColor(0), '#e5484d');
  assert.equal(levelColor(50), '#f5a623');
  assert.equal(levelColor(100), '#30a46c');
  assert.equal(levelColor(-20), levelColor(0));
  assert.equal(levelColor(500), levelColor(100));
  assert.equal(levelColor(Number.NaN), levelColor(0));
  for (let level = 0; level <= 100; level += 1) assert.match(levelColor(level), /^#[0-9a-f]{6}$/);
});
