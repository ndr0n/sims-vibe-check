import { NEED_KEYS, type NeedKey, type NeedLevels } from './needs';

export type VibeTier = 'thriving' | 'good' | 'okay' | 'low' | 'critical';

export interface Vibe {
  /** 0–100. */
  score: number;
  tier: VibeTier;
  label: string;
  /** A one-line caption in the app's own words, e.g. "Running on fumes". */
  caption: string;
  /** The need that most needs attention. */
  lowest: NeedKey;
}

const TIERS: readonly { tier: VibeTier; min: number; label: string; caption: string }[] = [
  { tier: 'thriving', min: 85, label: 'Thriving', caption: 'Living the dream' },
  { tier: 'good', min: 68, label: 'Good vibes', caption: 'All is well at home' },
  { tier: 'okay', min: 48, label: 'Doing okay', caption: 'Getting by, one thing at a time' },
  { tier: 'low', min: 28, label: 'Running low', caption: 'Running on fumes' },
  { tier: 'critical', min: 0, label: 'Send help', caption: 'Everything needs attention' },
];

/**
 * One number for "how are they doing".
 *
 * A plain average hides a single empty bar behind seven full ones, so the
 * lowest need pulls the score down: 60% average, 40% lowest need.
 */
export function vibeOf(levels: NeedLevels): Vibe {
  let sum = 0;
  let lowest: NeedKey = NEED_KEYS[0];
  for (const key of NEED_KEYS) {
    sum += levels[key];
    if (levels[key] < levels[lowest]) lowest = key;
  }
  const mean = sum / NEED_KEYS.length;
  const score = Math.round(0.6 * mean + 0.4 * levels[lowest]);
  const tier = TIERS.find((candidate) => score >= candidate.min) ?? TIERS[TIERS.length - 1];
  return { score, tier: tier.tier, label: tier.label, caption: tier.caption, lowest };
}
