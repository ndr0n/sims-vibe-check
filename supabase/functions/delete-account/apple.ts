/**
 * Revoking Sign in with Apple tokens.
 *
 * Apple asks apps that offer Sign in with Apple to revoke the user's tokens
 * when the account is deleted. Supabase does not keep Apple's tokens, so the
 * app asks Apple for a fresh authorization code at deletion time and this
 * module trades it for a token and revokes that.
 *
 * Only web-standard APIs are used here (fetch, WebCrypto), so the same file
 * runs in the Supabase function and in the Node unit test.
 */

export interface AppleCredentials {
  /** Apple Developer team ID. */
  teamId: string;
  /** ID of the "Sign in with Apple" key. */
  keyId: string;
  /** The app's bundle ID (the client the user signed in to). */
  clientId: string;
  /** Contents of the .p8 key file. "\n" written as two characters is accepted. */
  privateKeyPem: string;
}

const APPLE_AUDIENCE = 'https://appleid.apple.com';

function base64UrlFromBytes(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlFromText(value: string): string {
  return base64UrlFromBytes(new TextEncoder().encode(value));
}

function derFromPem(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/**
 * The short-lived "client secret" Apple expects: a JWT signed with the app's
 * Sign in with Apple key (ES256).
 */
export async function createAppleClientSecret(
  credentials: AppleCredentials,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  const header = { alg: 'ES256', kid: credentials.keyId, typ: 'JWT' };
  const claims = {
    iss: credentials.teamId,
    iat: nowSeconds,
    exp: nowSeconds + 300,
    aud: APPLE_AUDIENCE,
    sub: credentials.clientId,
  };
  const signingInput = `${base64UrlFromText(JSON.stringify(header))}.${base64UrlFromText(JSON.stringify(claims))}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    derFromPem(credentials.privateKeyPem),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64UrlFromBytes(new Uint8Array(signature))}`;
}

export type AppleRevokeResult =
  | { revoked: true }
  | { revoked: false; step: 'exchange' | 'revoke'; status: number; detail: string };

/**
 * Trades a fresh authorization code for a refresh token, then revokes it.
 * `fetchImpl` is injectable for tests.
 */
export async function revokeAppleAuthorization(
  credentials: AppleCredentials,
  authorizationCode: string,
  fetchImpl: typeof fetch = fetch,
): Promise<AppleRevokeResult> {
  const clientSecret = await createAppleClientSecret(credentials);
  const form = (fields: Record<string, string>) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
  });

  const exchange = await fetchImpl(
    `${APPLE_AUDIENCE}/auth/token`,
    form({
      client_id: credentials.clientId,
      client_secret: clientSecret,
      code: authorizationCode,
      grant_type: 'authorization_code',
    }),
  );
  if (!exchange.ok) {
    return { revoked: false, step: 'exchange', status: exchange.status, detail: (await exchange.text()).slice(0, 200) };
  }
  const tokens = (await exchange.json()) as { refresh_token?: string; access_token?: string };
  const token = tokens.refresh_token ?? tokens.access_token;
  if (!token) {
    return { revoked: false, step: 'exchange', status: exchange.status, detail: 'Apple returned no token' };
  }

  const revoke = await fetchImpl(
    `${APPLE_AUDIENCE}/auth/revoke`,
    form({
      client_id: credentials.clientId,
      client_secret: clientSecret,
      token,
      token_type_hint: tokens.refresh_token ? 'refresh_token' : 'access_token',
    }),
  );
  if (!revoke.ok) {
    return { revoked: false, step: 'revoke', status: revoke.status, detail: (await revoke.text()).slice(0, 200) };
  }
  return { revoked: true };
}
