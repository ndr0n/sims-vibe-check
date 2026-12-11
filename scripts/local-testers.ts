/**
 * Makes two tester accounts on the local Supabase stack, so you can try the
 * real app (not the demo) as two people on your own computer.
 *
 *   npm run db:start
 *   npm run db:testers
 *
 * It then prints the command that starts the app against the local stack.
 * Safe to run again: accounts that already exist are left alone.
 *
 * Local only on purpose. On your hosted project, create testers in the
 * Supabase dashboard instead (docs/SETUP.md, step 2).
 */

import { adminClient, stackConfig } from '../tests/helpers/stack';

const PASSWORD = 'vibecheck-local';
const TESTERS = ['tester1@example.test', 'tester2@example.test'];

async function main(): Promise<void> {
  const config = stackConfig();
  const host = new URL(config.url).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error(`This only runs against the local stack, and ${config.url} is not local.`);
  }

  const admin = adminClient();
  for (const email of TESTERS) {
    const { error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    if (error && !/already/i.test(error.message)) throw new Error(`Could not create ${email}: ${error.message}`);
    console.log(`${error ? 'already there' : 'created'}  ${email}`);
  }

  console.log(`
Two tester accounts are ready on the local server (password for both: ${PASSWORD}):
  ${TESTERS.join('\n  ')}

Start the app against the local server:

  EXPO_PUBLIC_SUPABASE_URL=${config.url} EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${config.publishableKey} npm run web

Then open the address it shows in two windows that do not share a login
(one normal window and one private window, or two different browsers).
In each: "Tester sign-in" at the bottom of the first page, then
"Sign in with a tester account", and sign in as one of the two testers.
`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
