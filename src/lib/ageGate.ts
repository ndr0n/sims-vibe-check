/**
 * Remembers, on this device only, that someone entered an age under the
 * minimum, so they cannot simply go back and type a different birthday.
 * The birthday itself is never stored or sent anywhere.
 */

import { deviceStorage } from './deviceStorage';

const KEY = 'vibecheck.ageGate.blockedAt';
const BLOCK_MS = 24 * 60 * 60 * 1000;

export function markUnderAge(): void {
  try {
    deviceStorage()?.setItem(KEY, String(Date.now()));
  } catch {
    // Storage unavailable: the gate still blocked this attempt.
  }
}

export function isAgeBlocked(): boolean {
  try {
    const raw = deviceStorage()?.getItem(KEY);
    if (!raw) return false;
    const blockedAt = Number(raw);
    return Number.isFinite(blockedAt) && Date.now() - blockedAt < BLOCK_MS;
  } catch {
    return false;
  }
}
