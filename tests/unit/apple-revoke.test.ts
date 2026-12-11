import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAppleClientSecret, revokeAppleAuthorization } from '../../supabase/functions/delete-account/apple';

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function testCredentials() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64');
  const pem = `-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g)!.join('\n')}\n-----END PRIVATE KEY-----`;
  return {
    publicKey: pair.publicKey,
    credentials: { teamId: 'TEAM123456', keyId: 'KEY1234567', clientId: 'com.example.vibecheck', privateKeyPem: pem },
  };
}

test('the Apple client secret is a correctly signed ES256 token', async () => {
  const { publicKey, credentials } = await testCredentials();
  const jwt = await createAppleClientSecret(credentials, 1_800_000_000);
  const [header, claims, signature] = jwt.split('.');

  assert.deepEqual(JSON.parse(Buffer.from(base64UrlToBytes(header)).toString()), {
    alg: 'ES256',
    kid: 'KEY1234567',
    typ: 'JWT',
  });
  assert.deepEqual(JSON.parse(Buffer.from(base64UrlToBytes(claims)).toString()), {
    iss: 'TEAM123456',
    iat: 1_800_000_000,
    exp: 1_800_000_300,
    aud: 'https://appleid.apple.com',
    sub: 'com.example.vibecheck',
  });
  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    publicKey,
    base64UrlToBytes(signature),
    new TextEncoder().encode(`${header}.${claims}`),
  );
  assert.equal(valid, true);
});

test('a key pasted with escaped newlines still works', async () => {
  const { credentials } = await testCredentials();
  const escaped = { ...credentials, privateKeyPem: credentials.privateKeyPem.replace(/\n/g, '\\n') };
  assert.equal((await createAppleClientSecret(escaped)).split('.').length, 3);
});

test('revocation exchanges the code, then revokes the refresh token', async () => {
  const { credentials } = await testCredentials();
  const calls: { url: string; fields: Record<string, string> }[] = [];
  const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, fields: Object.fromEntries(new URLSearchParams(String(init?.body))) });
    if (url.endsWith('/auth/token')) {
      return new Response(JSON.stringify({ refresh_token: 'refresh-abc', access_token: 'access-abc' }), { status: 200 });
    }
    return new Response('', { status: 200 });
  }) as typeof fetch;

  const result = await revokeAppleAuthorization(credentials, 'code-123', fakeFetch);
  assert.deepEqual(result, { revoked: true });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://appleid.apple.com/auth/token');
  assert.equal(calls[0].fields.code, 'code-123');
  assert.equal(calls[0].fields.grant_type, 'authorization_code');
  assert.equal(calls[0].fields.client_id, 'com.example.vibecheck');
  assert.equal(calls[1].url, 'https://appleid.apple.com/auth/revoke');
  assert.equal(calls[1].fields.token, 'refresh-abc');
  assert.equal(calls[1].fields.token_type_hint, 'refresh_token');
});

test('a rejected code is reported, not thrown', async () => {
  const { credentials } = await testCredentials();
  const fakeFetch = (async () => new Response('{"error":"invalid_grant"}', { status: 400 })) as typeof fetch;
  const result = await revokeAppleAuthorization(credentials, 'stale-code', fakeFetch);
  assert.equal(result.revoked, false);
  assert.ok(!result.revoked && result.step === 'exchange' && result.status === 400);
});
