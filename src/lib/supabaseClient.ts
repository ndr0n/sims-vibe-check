/**
 * The one Supabase client for the app (phone and web).
 *
 * Kept separate from src/backend/supabase.ts because this file needs
 * phone-specific pieces (session storage, app foreground/background), while
 * the backend module must stay runnable from plain Node for the tests.
 */

import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  // During the static web export this code runs in Node, where there is no
  // browser storage. Sessions are only kept where storage exists.
  const storage = typeof localStorage !== 'undefined' ? localStorage : undefined;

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
