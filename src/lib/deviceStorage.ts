import 'expo-sqlite/localStorage/install';

/**
 * Small key-value storage that survives restarts.
 *
 * This is the version for phones: the import above installs a `localStorage`
 * backed by a local database. The web has its own version of this file,
 * deviceStorage.web.ts, which uses the browser's localStorage and never loads
 * the database module (the development server cannot bundle it for the web).
 */
export function deviceStorage(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}
