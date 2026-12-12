/**
 * What a set of levels says in words and pictures: a short note for each need
 * that is very low or very high ("Exhausted", "Well fed"), and the one need
 * that is on someone's mind.
 *
 * Pure data and helpers: no React Native imports, so the test scripts can load
 * this file directly.
 */

import { NEEDS, type NeedDefinition, type NeedKey, type NeedLevels } from './needs';

/** At or below this, a need gets its low note. */
export const LOW_LEVEL = 25;
/** At or above this, a need gets its high note. */
export const HIGH_LEVEL = 80;
/** At or below this, the lowest need shows up as a thought. */
export const THOUGHT_LEVEL = 40;

export type FeelingTone = 'low' | 'high';

export interface Feeling {
  key: NeedKey;
  /** The need's own note, e.g. "Exhausted". */
  text: string;
  tone: FeelingTone;
  level: number;
}

/** The note for one need at one level, or null in the unremarkable middle. */
export function hintFor(need: NeedDefinition, level: number): string | null {
  if (level <= LOW_LEVEL) return need.lowHint;
  if (level >= HIGH_LEVEL) return need.highHint;
  return null;
}

/**
 * Every note worth showing, most pressing first: the low needs from the
 * emptiest up, then the high ones from the fullest down.
 */
export function feelingsOf(levels: NeedLevels): Feeling[] {
  const low: Feeling[] = [];
  const high: Feeling[] = [];
  for (const need of NEEDS) {
    const level = levels[need.key];
    if (level <= LOW_LEVEL) low.push({ key: need.key, text: need.lowHint, tone: 'low', level });
    else if (level >= HIGH_LEVEL) high.push({ key: need.key, text: need.highHint, tone: 'high', level });
  }
  low.sort((a, b) => a.level - b.level);
  high.sort((a, b) => b.level - a.level);
  return [...low, ...high];
}

/**
 * The need someone is "thinking about": their lowest one, once it is low
 * enough to matter. Null when nothing is pressing.
 */
export function thoughtOf(levels: NeedLevels): NeedKey | null {
  let lowest: NeedKey = NEEDS[0].key;
  for (const need of NEEDS) {
    if (levels[need.key] < levels[lowest]) lowest = need.key;
  }
  return levels[lowest] <= THOUGHT_LEVEL ? lowest : null;
}
