import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

/**
 * src/lib/config.ts reads its settings from app.json. These checks keep the
 * two in step: every setting the app looks up must exist in app.json, so the
 * setup guide's "fill in app.json" step always has somewhere to put it.
 */

const root = join(__dirname, '../..');
const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
const configSource = readFileSync(join(root, 'src/lib/config.ts'), 'utf8');

test('every setting the app reads has a slot in app.json', () => {
  const keys = [...configSource.matchAll(/setting\(process\.env\.\w+, '(\w+)'/g)].map((match) => match[1]);
  assert.ok(keys.length >= 7, `found ${keys.length} settings`);
  for (const key of keys) {
    assert.equal(typeof app.extra[key], 'string', `app.json → expo.extra.${key}`);
  }
});

test('the settings are read from app.json itself, not from a cached copy', () => {
  assert.match(configSource, /from '\.\.\/\.\.\/app\.json'/);
  assert.doesNotMatch(configSource, /from 'expo-constants'/);
});
