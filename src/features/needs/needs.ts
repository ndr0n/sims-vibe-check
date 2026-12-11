/**
 * The eight needs. Pure data and helpers: no React Native imports, so the test
 * scripts can load this file directly.
 *
 * The keys match the column names of the `needs` table.
 */

export const NEED_KEYS = [
  'hunger',
  'energy',
  'fun',
  'social',
  'hygiene',
  'bladder',
  'comfort',
  'environment',
] as const;

export type NeedKey = (typeof NEED_KEYS)[number];
export type NeedLevels = Record<NeedKey, number>;

export const NEED_MIN = 0;
export const NEED_MAX = 100;
export const DEFAULT_LEVEL = 50;

export interface NeedDefinition {
  key: NeedKey;
  label: string;
  /** Shown under the bar when the level is low. */
  lowHint: string;
  /** Shown under the bar when the level is high. */
  highHint: string;
}

export const NEEDS: readonly NeedDefinition[] = [
  { key: 'hunger', label: 'Hunger', lowHint: 'Starving', highHint: 'Well fed' },
  { key: 'energy', label: 'Energy', lowHint: 'Exhausted', highHint: 'Wide awake' },
  { key: 'fun', label: 'Fun', lowHint: 'Bored stiff', highHint: 'Having a blast' },
  { key: 'social', label: 'Social', lowHint: 'Lonely', highHint: 'Connected' },
  { key: 'hygiene', label: 'Hygiene', lowHint: 'Need a shower', highHint: 'Squeaky clean' },
  { key: 'bladder', label: 'Bladder', lowHint: 'Bursting', highHint: 'All good' },
  { key: 'comfort', label: 'Comfort', lowHint: 'Aching', highHint: 'Cosy' },
  { key: 'environment', label: 'Environment', lowHint: 'Place is a mess', highHint: 'Lovely space' },
];

export function needDefinition(key: NeedKey): NeedDefinition {
  const found = NEEDS.find((need) => need.key === key);
  if (!found) throw new Error(`Unknown need: ${key}`);
  return found;
}

/** Rounds to a whole number and keeps it inside 0–100. Non-numbers become the default. */
export function clampLevel(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_LEVEL;
  return Math.min(NEED_MAX, Math.max(NEED_MIN, Math.round(value)));
}

export function defaultLevels(): NeedLevels {
  return {
    hunger: DEFAULT_LEVEL,
    energy: DEFAULT_LEVEL,
    fun: DEFAULT_LEVEL,
    social: DEFAULT_LEVEL,
    hygiene: DEFAULT_LEVEL,
    bladder: DEFAULT_LEVEL,
    comfort: DEFAULT_LEVEL,
    environment: DEFAULT_LEVEL,
  };
}

/** Builds a full, clamped set of levels from anything shaped like a `needs` row. */
export function levelsFromRow(row: Partial<Record<NeedKey, unknown>>): NeedLevels {
  const levels = defaultLevels();
  for (const key of NEED_KEYS) {
    const value = row[key];
    if (typeof value === 'number') levels[key] = clampLevel(value);
  }
  return levels;
}

/** True when `a` is strictly newer than `b` (ISO timestamps). */
export function isNewer(a: string, b: string | null | undefined): boolean {
  if (!b) return true;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta)) return false;
  if (Number.isNaN(tb)) return true;
  if (ta !== tb) return ta > tb;
  // Same millisecond: Postgres timestamps carry microseconds, so fall back to
  // comparing the text, which sorts correctly for equal-length ISO strings.
  return a.length === b.length ? a > b : false;
}
