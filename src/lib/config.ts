/**
 * Settings for this build.
 *
 * Each value comes from app.json ("expo.extra"), which is the one place to
 * fill in for real builds (see docs/SETUP.md). An EXPO_PUBLIC_* environment
 * variable, when set, wins over app.json: handy for pointing a development
 * run at a local server without editing anything (see .env.example).
 *
 * app.json is imported as a file on purpose. Reading it through
 * expo-constants looks equivalent, but on the web Expo bakes a copy of
 * app.json into the bundle and caches that copy, so an edited setting could
 * be silently ignored by the next web export. A direct import is always
 * re-read when the file changes, on every platform.
 */

import appJson from '../../app.json';

const expo = appJson.expo;
const extra: Record<string, unknown> = expo.extra ?? {};

function setting(fromEnvironment: string | undefined, key: string, fallback = ''): string {
  if (fromEnvironment !== undefined && fromEnvironment !== '') return fromEnvironment;
  const value = extra[key];
  return typeof value === 'string' && value !== '' ? value : fallback;
}

/** The name people see. Change it in app.json ("name"); nothing else needs editing. */
export const APP_NAME: string = expo.name || 'Vibe Check';

/** From "scheme" in app.json. Invite links use it: vibecheck://invite?code=… */
export const APP_SCHEME: string = expo.scheme || 'vibecheck';

export const APP_VERSION: string = expo.version || '1.0.0';

// Each process.env.EXPO_PUBLIC_* must be written out in full: Expo replaces
// these exact expressions when it builds the app.
export const SUPABASE_URL = setting(process.env.EXPO_PUBLIC_SUPABASE_URL, 'supabaseUrl').replace(/\/+$/, '');
export const SUPABASE_PUBLISHABLE_KEY = setting(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, 'supabasePublishableKey');

/** Where the web pages are hosted, e.g. https://vibe-check.expo.app (no trailing slash). */
export const WEB_URL = setting(process.env.EXPO_PUBLIC_WEB_URL, 'webUrl').replace(/\/+$/, '');

export const SUPPORT_EMAIL = setting(process.env.EXPO_PUBLIC_SUPPORT_EMAIL, 'supportEmail', 'support@example.com');

/** Shown in the privacy policy and terms as the party responsible for the app. */
export const DEVELOPER_NAME = setting(process.env.EXPO_PUBLIC_DEVELOPER_NAME, 'developerName', '[Your name or company]');

export const APP_STORE_URL = setting(process.env.EXPO_PUBLIC_APP_STORE_URL, 'appStoreUrl');
export const PLAY_STORE_URL = setting(process.env.EXPO_PUBLIC_PLAY_STORE_URL, 'playStoreUrl');

/**
 * AdMob banner ad unit IDs (the ones with a slash, from AdMob → Apps → Ad units).
 * Left empty, the banner shows Google's test ads, which earn nothing. The AdMob
 * app IDs (the ones with a tilde) go in the react-native-google-mobile-ads
 * plugin entry in app.json, and a new build is needed after changing either.
 */
export const ADMOB_BANNER_ANDROID = setting(process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID, 'admobBannerAndroid');
export const ADMOB_BANNER_IOS = setting(process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS, 'admobBannerIos');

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
