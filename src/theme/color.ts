/** Small helpers for working with `#rrggbb` colours. */

function channels(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function toward(hex: string, target: number, amount: number): string {
  const mixed = channels(hex).map((channel) => Math.round(channel + (target - channel) * amount));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** The colour mixed with white (amount 0–1). */
export function tint(hex: string, amount: number): string {
  return toward(hex, 255, amount);
}

/** The colour mixed with black (amount 0–1). */
export function shade(hex: string, amount: number): string {
  return toward(hex, 0, amount);
}

/** The colour at the given opacity (0–1). */
export function alpha(hex: string, opacity: number): string {
  const [r, g, b] = channels(hex);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}
