/**
 * Bar colour for a level: red when empty, amber in the middle, green when full.
 */

type Rgb = readonly [number, number, number];

const EMPTY: Rgb = [229, 72, 77]; // red
const MIDDLE: Rgb = [245, 166, 35]; // amber
const FULL: Rgb = [48, 164, 108]; // green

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

export function levelColor(level: number): string {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(level) ? level : 0));
  if (clamped <= 50) return toHex(mix(EMPTY, MIDDLE, clamped / 50));
  return toHex(mix(MIDDLE, FULL, (clamped - 50) / 50));
}
