/**
 * delete-account — permanently deletes the signed-in user's account.
 *
 * Called by the app (Settings → Delete account) with the user's own session.
 * Deleting the auth user cascades to every row that belongs to them
 * (profile, needs, friendships, requests, blocks).
 *
 * Optional secrets, for revoking Sign in with Apple tokens:
 *   APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_CLIENT_ID (the bundle ID), APPLE_PRIVATE_KEY (.p8 contents)
 * Without them the account is still deleted; revocation is skipped.
 *
 * Deploy:  npm run deploy:function
 *   (= supabase functions deploy delete-account --use-api --no-verify-jwt)
 * The platform's own token check is switched off for this function (here and
 * in supabase/config.jsonc), on purpose. The function identifies the caller
 * itself, below, by asking the auth server who the token belongs to, and
 * refuses everyone else; that works with every kind of key. Supabase's guide
 * to signing keys also warns that the platform check can break when a
 * project's keys are rotated, so this leaves the one check that always works.
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

import { revokeAppleAuthorization, type AppleCredentials } from './apple.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function appleCredentials(): AppleCredentials | null {
  const teamId = Deno.env.get('APPLE_TEAM_ID');
  const keyId = Deno.env.get('APPLE_KEY_ID');
  const clientId = Deno.env.get('APPLE_CLIENT_ID');
  const privateKeyPem = Deno.env.get('APPLE_PRIVATE_KEY');
  if (!teamId || !keyId || !clientId || !privateKeyPem) return null;
  return { teamId, keyId, clientId, privateKeyPem };
}

/**
 * The key that lets this function delete users. Supabase provides it:
 *   - SUPABASE_SECRET_KEYS: the new-style keys, as JSON like {"default":"sb_secret_…"}
 *   - SUPABASE_SERVICE_ROLE_KEY: the legacy key, on projects that still have one
 * SB_SECRET_KEY is an override you can set yourself with `supabase secrets set`
 * (names starting with SUPABASE_ are reserved and cannot be set by hand).
 */
function adminKeyFromEnvironment(): string | null {
  const override = Deno.env.get('SB_SECRET_KEY');
  if (override) return override;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, unknown>;
    const chosen = keys.default ?? Object.values(keys)[0];
    if (typeof chosen === 'string' && chosen !== '') return chosen;
  } catch {
    // Not JSON: fall through to the other names.
  }
  return Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? null;
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const adminKey = adminKeyFromEnvironment();
  if (!url || !adminKey) {
    console.error('delete-account: SUPABASE_URL or the admin key is missing');
    return json(500, { error: 'server_not_configured' });
  }

  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return json(401, { error: 'not_authenticated' });

  const admin = createClient(url, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // Ask the auth server who this token belongs to. This is the only identity
  // the function trusts; nothing in the request body can name another user.
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json(401, { error: 'not_authenticated' });

  let appleAuthorizationCode: string | null = null;
  try {
    const body = (await request.json()) as { appleAuthorizationCode?: unknown };
    if (typeof body?.appleAuthorizationCode === 'string' && body.appleAuthorizationCode.length > 0) {
      appleAuthorizationCode = body.appleAuthorizationCode;
    }
  } catch {
    // No body is fine.
  }

  // Revoke Apple tokens when we can. A failure here must not keep someone's
  // account alive against their wishes, so it is logged and deletion goes on.
  let appleRevoked: boolean | null = null;
  const credentials = appleCredentials();
  if (appleAuthorizationCode && credentials) {
    try {
      const result = await revokeAppleAuthorization(credentials, appleAuthorizationCode);
      appleRevoked = result.revoked;
      if (!result.revoked) {
        console.error(`delete-account: Apple ${result.step} failed (${result.status}): ${result.detail}`);
      }
    } catch (error) {
      appleRevoked = false;
      console.error('delete-account: Apple revocation threw', error);
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('delete-account: deleteUser failed', deleteError);
    return json(500, { error: 'delete_failed' });
  }

  return json(200, { deleted: true, appleRevoked });
});
