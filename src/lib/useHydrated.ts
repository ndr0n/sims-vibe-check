import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False while a pre-rendered web page is being brought to life, true afterwards
 * (and always true in the phone apps).
 *
 * The website's pages are rendered to HTML ahead of time, where nothing is
 * known about the visitor: not dark mode, not the address they opened, not
 * what is stored in their browser. The first render in the browser has to
 * match that HTML, so anything depending on those waits for this to be true.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
