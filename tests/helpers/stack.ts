/**
 * Test helpers: connect to a Supabase stack and create throwaway users that
 * drive the app's own backend module (src/backend/supabase.ts).
 *
 * Which stack:
 *   - If SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY are set,
 *     that project is used (for example your hosted project).
 *   - Otherwise the local stack started with `npm run db:start`.
 *
 * Never point this at a project with real users: it creates and deletes accounts.
 */

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';

import { createSupabaseBackend } from '../../src/backend/supabase';
import type { Backend, Profile } from '../../src/backend/types';
import { AVATAR_COLORS, AVATAR_EMOJIS } from '../../src/features/profile/avatars';

export interface StackConfig {
  url: string;
  publishableKey: string;
  secretKey: string;
  /** Only known for the local stack (or when DB_URL is set). */
  dbUrl: string | null;
}

let cachedConfig: StackConfig | null = null;

export function stackConfig(): StackConfig {
  if (cachedConfig) return cachedConfig;

  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, DB_URL } = process.env;
  if (SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY && SUPABASE_SECRET_KEY) {
    cachedConfig = {
      url: SUPABASE_URL,
      publishableKey: SUPABASE_PUBLISHABLE_KEY,
      secretKey: SUPABASE_SECRET_KEY,
      dbUrl: DB_URL ?? null,
    };
    return cachedConfig;
  }

  let raw: string;
  try {
    raw = execFileSync('npx', ['supabase', 'status', '--output-format', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    throw new Error(
      'No Supabase stack found. Start the local one with `npm run db:start`, or set ' +
        'SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY.',
    );
  }
  const parsed = JSON.parse(raw.slice(raw.indexOf('{'))) as Record<string, unknown>;
  const env = (parsed.env ?? parsed) as Record<string, string | undefined>;
  if (!env.API_URL || !env.PUBLISHABLE_KEY || !env.SECRET_KEY) {
    throw new Error('Could not read the local stack settings from `supabase status`.');
  }
  cachedConfig = {
    url: env.API_URL,
    publishableKey: env.PUBLISHABLE_KEY,
    secretKey: env.SECRET_KEY,
    dbUrl: env.DB_URL ?? null,
  };
  return cachedConfig;
}

let cachedAdmin: SupabaseClient | null = null;

/** A client with the secret key: bypasses row level security. Tests only. */
export function adminClient(): SupabaseClient {
  if (cachedAdmin) return cachedAdmin;
  const config = stackConfig();
  cachedAdmin = createClient(config.url, config.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedAdmin;
}

/** A fresh client with no session, as the app has before sign-in. */
export function anonymousClient(): SupabaseClient {
  const config = stackConfig();
  return createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  client: SupabaseClient;
  backend: Backend;
  profile: Profile;
}

const createdUserIds: string[] = [];
const openClients: SupabaseClient[] = [];

function randomSuffix(): string {
  return randomBytes(4).toString('hex');
}

export interface SignedInUser {
  id: string;
  email: string;
  password: string;
  client: SupabaseClient;
  backend: Backend;
}

/** Creates an account and signs in, but does not create a profile. */
export async function createSignedInUser(label: string): Promise<SignedInUser> {
  const email = `${label}-${randomSuffix()}@example.test`;
  const password = `pw-${randomBytes(12).toString('hex')}`;

  const created = await adminClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) {
    throw new Error(`Could not create test user ${label}: ${created.error?.message ?? 'no user returned'}`);
  }
  const id = created.data.user.id;
  createdUserIds.push(id);

  const client = anonymousClient();
  openClients.push(client);
  const backend = createSupabaseBackend(client);
  await backend.signInWithPassword(email, password);
  return { id, email, password, client, backend };
}

/** Creates an account, signs in, and completes onboarding. */
export async function createTestUser(label: string): Promise<TestUser> {
  const user = await createSignedInUser(label);
  const profile = await user.backend.createProfile({
    username: `${label}_${randomSuffix()}`.toLowerCase().slice(0, 20),
    displayName: `Test ${label}`,
    avatarEmoji: AVATAR_EMOJIS[0],
    avatarColor: AVATAR_COLORS[0],
    ageConfirmed: true,
    termsAccepted: true,
  });
  return { ...user, profile };
}

/** Makes two users friends through the same calls the app makes. */
export async function befriend(a: TestUser, b: TestUser): Promise<void> {
  await a.backend.sendFriendRequest(b.id);
  const incoming = (await b.backend.listFriendRequests()).find(
    (request) => request.direction === 'incoming' && request.user.id === a.id,
  );
  if (!incoming) throw new Error('befriend: the request did not arrive');
  await b.backend.respondToFriendRequest(incoming.id, true);
}

/** Runs SQL as the database owner. Local stack (or DB_URL) only. */
export async function sql<T extends pg.QueryResultRow = pg.QueryResultRow>(
  query: string,
  params: unknown[] = [],
): Promise<T[]> {
  const { dbUrl } = stackConfig();
  if (!dbUrl) throw new Error('Direct SQL needs DB_URL (available automatically on the local stack).');
  const connection = new pg.Client({ connectionString: dbUrl });
  await connection.connect();
  try {
    const result = await connection.query<T>(query, params);
    return result.rows;
  } finally {
    await connection.end();
  }
}

export function hasDirectSql(): boolean {
  return stackConfig().dbUrl !== null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Deletes every account this process created and closes all connections. */
export async function cleanup(): Promise<void> {
  for (const client of openClients.splice(0)) {
    try {
      await client.removeAllChannels();
      client.realtime.disconnect();
    } catch {
      // best effort
    }
  }
  const admin = adminClient();
  for (const id of createdUserIds.splice(0)) {
    await admin.auth.admin.deleteUser(id).catch(() => undefined);
  }
}

/** For tests that delete an account themselves. */
export function forgetUser(id: string): void {
  const index = createdUserIds.indexOf(id);
  if (index >= 0) createdUserIds.splice(index, 1);
}
