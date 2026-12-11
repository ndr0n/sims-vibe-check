import type { useRouter } from 'expo-router';

type AppRouter = ReturnType<typeof useRouter>;

/**
 * Leaves the current screen for one of the tabs.
 *
 * When the tabs are already underneath (the usual case) this goes back to
 * them, rather than opening a second copy on top. When the screen was opened
 * on its own (a web address typed in directly), it is replaced.
 */
export function returnToTab(router: AppRouter, tab: '/' | '/friends' | '/me'): void {
  if (router.canDismiss()) router.dismissTo(tab);
  else router.replace(tab);
}
