import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  USERNAME_PATTERN,
  cleanFriendCode,
  formatFriendCode,
  normalizeUsername,
} from '../../src/features/profile/avatars';
import { ageInYears, timeAgo } from '../../src/lib/time';

test('the app offers exactly the avatars the database accepts', () => {
  const folder = join(__dirname, '../../supabase/migrations');
  const sql = readdirSync(folder)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => readFileSync(join(folder, name), 'utf8'))
    .join('\n');
  const body = /function private\.avatar_emojis\(\)[\s\S]*?select array\[([\s\S]*?)\]/.exec(sql);
  assert.ok(body, 'private.avatar_emojis() not found in the migrations');
  const inDatabase = [...body[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(inDatabase, [...AVATAR_EMOJIS]);
  assert.equal(new Set(AVATAR_EMOJIS).size, AVATAR_EMOJIS.length, 'no duplicates');
});

test('avatar colours are six-digit hex colours, as the database requires', () => {
  for (const color of AVATAR_COLORS) assert.match(color, /^#[0-9A-Fa-f]{6}$/);
});

test('usernames: 3–20 lowercase letters, digits and underscores', () => {
  for (const good of ['abc', 'riley_01', 'a'.repeat(20), '___']) assert.ok(USERNAME_PATTERN.test(good), good);
  for (const bad of ['ab', 'a'.repeat(21), 'Riley', 'has space', 'dash-ed', 'émile', '']) {
    assert.ok(!USERNAME_PATTERN.test(bad), bad);
  }
  assert.equal(normalizeUsername('  @Riley_01 '), 'riley_01');
});

test('friend codes are shown as ABCD-2345 and read back from links and typing', () => {
  assert.equal(formatFriendCode('abcd2345'), 'ABCD-2345');
  assert.equal(cleanFriendCode('abcd-2345'), 'ABCD2345');
  assert.equal(cleanFriendCode(' ABCD 2345 '), 'ABCD2345');
  assert.equal(cleanFriendCode(['WXYZ6789', 'ignored']), 'WXYZ6789');
  assert.equal(cleanFriendCode('ABCD234'), '', 'too short');
  assert.equal(cleanFriendCode('ABCD01234'), '', 'too long');
  assert.equal(cleanFriendCode('ABCD1O34'), '', 'letters and digits that look alike are never used');
  assert.equal(cleanFriendCode(undefined), '');
});

test('age is counted in whole years up to today', () => {
  const today = new Date(2026, 11, 11); // 11 December 2026
  assert.equal(ageInYears(2013, 12, 11, today), 13, 'thirteenth birthday today');
  assert.equal(ageInYears(2013, 12, 12, today), 12, 'thirteenth birthday tomorrow');
  assert.equal(ageInYears(2000, 1, 1, today), 26);
  assert.equal(ageInYears(2026, 12, 11, today), 0);
});

test('dates that do not exist, or lie in the future, are rejected', () => {
  const today = new Date(2026, 11, 11);
  assert.equal(ageInYears(2001, 2, 31, today), null);
  assert.equal(ageInYears(2001, 13, 1, today), null);
  assert.equal(ageInYears(2027, 1, 1, today), null);
  assert.equal(ageInYears(1800, 1, 1, today), null);
  assert.equal(ageInYears(2001.5, 1, 1, today), null);
  assert.equal(ageInYears(2004, 2, 29, today), 22, '29 February in a leap year is real');
});

test('"time ago" labels', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  const ago = (seconds: number) => timeAgo(new Date(now - seconds * 1000).toISOString(), now);
  assert.equal(ago(5), 'just now');
  assert.equal(ago(5 * 60), '5 min ago');
  assert.equal(ago(3 * 3600), '3 h ago');
  assert.equal(ago(2 * 86400), '2 d ago');
  assert.equal(ago(-30), 'just now', 'a clock slightly ahead never shows a negative time');
  assert.equal(timeAgo(null, now), '');
  assert.equal(timeAgo('not a date', now), '');
});
