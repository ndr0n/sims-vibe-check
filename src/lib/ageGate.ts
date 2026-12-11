/**
 * Remembers, on this device only, that someone entered an age under the
 * minimum, so they cannot simply go back and type a different birthday.
 * The birthday itself is never stored or sent anywhere.
 */

import 'expo-sqlite/localStorage/install';

const KEY = 'vibecheck.ageGate.blockedAt';
const BLOCK_MS = 24 * 60 * 60 * 1000;

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function markUnderAge(): void {
  try {
    storage()?.setItem(KEY, String(Date.now()));
  } catch {
    // Storage unavailable: the gate still blocked this attempt.
  }
}

export function isAgeBlocked(): boolean {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return false;
    const blockedAt = Number(raw);
    return Number.isFinite(blockedAt) && Date.now() - blockedAt < BLOCK_MS;
  } catch {
    return false;
  }
}
