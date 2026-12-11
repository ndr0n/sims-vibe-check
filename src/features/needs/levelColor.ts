/**
 * Meter colour for a level: fresh green when full, sliding through lime and
 * sunny yellow to orange and then red as it empties.
 *
 * The steps line up with the overall mood names in vibe.ts: green is good,
 * yellow is okay, orange is running low, red needs attention.
 */

type Rgb = readonly [number, number, number];

/** Level → colour, lowest first. Levels in between are blended. */
const STOPS: readonly (readonly [number, Rgb])[] = [
  [0, [235, 77, 61]], // red
  [25, [255, 134, 36]], // orange
  [45, [255, 200, 31]], // yellow
  [68, [140, 210, 50]], // lime
  [100, [43, 196, 93]], // green
];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return [
    Math.round(from[0] + (to[0] - from[0]) * amount),
    Math.round(from[1] + (to[1] - from[1]) * amount),
    Math.round(from[2] + (to[2] - from[2]) * amount),
  ];
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function levelRgb(level: number): Rgb {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(level) ? level : 0));
  for (let index = 1; index < STOPS.length; index += 1) {
    const [from, fromColor] = STOPS[index - 1];
    const [to, toColor] = STOPS[index];
    if (clamped <= to) return mix(fromColor, toColor, (clamped - from) / (to - from));
  }
  return STOPS[STOPS.length - 1][1];
}

export function levelColor(level: number): string {
  return toHex(levelRgb(level));
}

export interface LevelShades {
  /** The colour itself. */
  base: string;
  /** Lighter, for the top of a glossy fill. */
  light: string;
  /** Darker, for the bottom of a fill and for outlines. */
  dark: string;
  /** Much darker, readable as text on a white or pale background. */
  ink: string;
}

/** The level's colour with the lighter and darker versions used to draw glossy meters. */
export function levelShades(level: number): LevelShades {
  const rgb = levelRgb(level);
  return {
    base: toHex(rgb),
    light: toHex(mix(rgb, WHITE, 0.34)),
    dark: toHex(mix(rgb, BLACK, 0.12)),
    ink: toHex(mix(rgb, BLACK, 0.52)),
  };
}
