/**
 * Avatar choices. An avatar is one emoji on a coloured circle: no photo
 * uploads, so there is nothing to moderate.
 *
 * AVATAR_EMOJIS must match private.avatar_emojis() in the database migration;
 * the server rejects anything else. tests/unit/profile.test.ts checks the two lists agree.
 */

export const AVATAR_EMOJIS = [
  '🙂', '😎', '🤓', '🥳', '😴', '🤠', '👻', '🤖', '👽', '🐱',
  '🐶', '🦊', '🐼', '🐸', '🐵', '🦄', '🐙', '🐝', '🦋', '🐢',
  '🐧', '🦉', '🐨', '🐯', '🦁', '🐰', '🐹', '🐷', '🌵', '🌻',
  '🍄', '🌈', '⭐', '🔥', '🍕', '🍩', '🥑', '🎧', '🎮', '⚡',
] as const;

export const AVATAR_COLORS = [
  '#6C5CE7', '#0984E3', '#00B894', '#00CEC9', '#FDCB6E', '#E17055',
  '#D63031', '#E84393', '#A29BFE', '#55EFC4', '#FAB1A0', '#636E72',
] as const;

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
export const DISPLAY_NAME_MAX = 30;

export function normalizeUsername(input: string): string {
  return input.trim().replace(/^@/, '').toLowerCase();
}

/** "ABCD2345" -> "ABCD-2345" for display. */
export function formatFriendCode(code: string): string {
  const clean = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

/**
 * A friend code typed by a person or carried by a link, reduced to its
 * 8 characters. Empty when it cannot be a code.
 */
export function cleanFriendCode(input: string | string[] | undefined): string {
  const raw = Array.isArray(input) ? input[0] : input;
  const cleaned = (raw ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return /^[A-Z2-9]{8}$/.test(cleaned) ? cleaned : '';
}
