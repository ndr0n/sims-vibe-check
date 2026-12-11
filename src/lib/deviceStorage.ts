import 'expo-sqlite/localStorage/install';

import { Platform } from 'react-native';

/**
 * Small key-value storage that survives restarts: the browser's localStorage
 * on the web, and the same interface backed by a local database on phones.
 *
 * Undefined while web pages are being pre-rendered at build time, where there
 * is no visitor and nothing to store.
 */
export function deviceStorage(): Storage | undefined {
  if (Platform.OS === 'web' && typeof window === 'undefined') return undefined;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}
