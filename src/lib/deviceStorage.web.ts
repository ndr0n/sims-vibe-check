/**
 * Small key-value storage that survives restarts: on the web, the browser's
 * own localStorage. (Phones use deviceStorage.ts.)
 *
 * Undefined while web pages are being pre-rendered at build time, where there
 * is no visitor and nothing to store, and when the browser refuses access
 * (some private modes do).
 */
export function deviceStorage(): Storage | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}
