/**
 * The one Supabase client for the app (phone and web).
 *
 * Kept separate from src/backend/supabase.ts because this file needs
 * phone-specific pieces (session storage, app foreground/background), while
 * the backend module must stay runnable from plain Node for the tests.
 */

import 'react-native-url-polyfill/auto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';
import { deviceStorage } from './deviceStorage';

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  // Sessions are kept wherever there is storage (not while web pages are
  // being pre-rendered at build time).
  const storage = deviceStorage();

  const created = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage,
      persistSession: storage !== undefined,
      autoRefreshToken: storage !== undefined,
      detectSessionInUrl: false,
    },
  });

  // Phones pause timers in the background, so token refresh is tied to the
  // app being in the foreground.
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') void created.auth.startAutoRefresh();
      else void created.auth.stopAutoRefresh();
    });
  }

  client = created;
  return created;
}
