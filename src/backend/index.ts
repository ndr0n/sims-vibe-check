import { BACKEND_MODE } from '../lib/config';
import { getSupabaseClient } from '../lib/supabaseClient';
import { createDemoBackend } from './demo';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

let backend: Backend | null = null;

/** The backend for this build: real or demo (see BACKEND_MODE in lib/config.ts). */
export function getBackend(): Backend {
  if (backend) return backend;
  backend = BACKEND_MODE === 'supabase' ? createSupabaseBackend(getSupabaseClient()) : createDemoBackend();
  return backend;
}
