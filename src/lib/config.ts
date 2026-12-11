/**
 * Everything that differs between "my laptop", "a test build" and "the store
 * build" lives here, read from EXPO_PUBLIC_* environment variables
 * (see .env.example and docs/SETUP.md).
 */

import Constants from 'expo-constants';

/** The name people see. Change it in app.json ("name"); nothing else needs editing. */
export const APP_NAME: string = Constants.expoConfig?.name ?? 'Vibe Check';

/** Must match "scheme" in app.json. Invite links use it: vibecheck://invite?code=… */
export const APP_SCHEME = 'vibecheck';

export const APP_VERSION: string = Constants.expoConfig?.version ?? '1.0.0';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** Where the web pages are hosted, e.g. https://vibe-check.expo.app (no trailing slash). */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@example.com';

/** Shown in the privacy policy and terms as the party responsible for the app. */
export const DEVELOPER_NAME = process.env.EXPO_PUBLIC_DEVELOPER_NAME ?? '[Your name or company]';

export const APP_STORE_URL = process.env.EXPO_PUBLIC_APP_STORE_URL ?? '';
export const PLAY_STORE_URL = process.env.EXPO_PUBLIC_PLAY_STORE_URL ?? '';

export const IS_CONFIGURED = SUPABASE_URL !== '' && SUPABASE_PUBLISHABLE_KEY !== '';

export type BackendMode = 'supabase' | 'demo' | 'unconfigured';

/**
 * - EXPO_PUBLIC_DEMO=1            → demo data, no server (for trying the app and screenshots)
 * - server settings present       → the real backend
 * - nothing set, development      → demo, so `npx expo start` just works
 * - nothing set, production build → an error screen, never a silent demo in the store
 */
export const BACKEND_MODE: BackendMode =
  process.env.EXPO_PUBLIC_DEMO === '1'
    ? 'demo'
    : IS_CONFIGURED
      ? 'supabase'
      : __DEV__
        ? 'demo'
        : 'unconfigured';

export const IS_DEMO = BACKEND_MODE === 'demo';

/** How often the app refetches as a safety net behind live updates. */
export const BACKSTOP_REFETCH_MS = 45_000;

export const MINIMUM_AGE = 13;
