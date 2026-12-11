/**
 * Two people, two browsers, one real Supabase stack: the app end to end.
 *
 * It signs both in with email + password (accounts created here and removed
 * afterwards), makes them friends through the screens, and checks that what
 * one does shows up on the other's screen without reloading.
 *
 *   npm run db:start                       # or set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
 *   EXPO_PUBLIC_SUPABASE_URL=… EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=… \
 *     npx expo export --platform web --output-dir dist-live
 *   npx tsx scripts/web-live-check.mts dist-live
 *
 * Never run it against a project with real users unless you are happy for it
 * to create and delete two test accounts there.
 */

import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import type { Browser, Page } from 'puppeteer-core';

import { adminClient } from '../tests/helpers/stack';
import {
  Report,
  byTestId,
  clickAt,
  clickTab,
  clickTestId,
  dragAcross,
  launchBrowser,
  newPhonePage,
  serveStatic,
  sleep,
  typeInto,
  waitForTestId,
  waitForText,
} from './lib/browser.mjs';

interface Person {
  label: string;
  email: string;
  password: string;
  username: string;
  displayName: string;
  id: string;
  page: Page;
  errors: string[];
}

const LIVE_WITHIN_MS = 2000;

async function createPerson(browser: Browser, label: string, run: string): Promise<Person> {
  const email = `${label}-${run}@example.test`;
  const password = randomBytes(12).toString('hex');
  const { data, error } = await adminClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`Could not create ${label}: ${error?.message}`);

  // Separate contexts = separate browsers: no shared sign-in.
  const context = await browser.createBrowserContext();
  const page = await newPhonePage(context as unknown as Browser);
  const errors: string[] = [];
  page.on('pageerror', (problem) => errors.push(String(problem)));
  page.on('console', (message) => {
    // Failed requests are recorded below with their address, which says more.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.request().method()} ${response.url()}`);
  });
  page.on('dialog', (dialog) => void dialog.accept());

  return {
    label,
    email,
    password,
    username: `${label}_${run}`,
    displayName: label[0].toUpperCase() + label.slice(1),
    id: data.user.id,
    page,
    errors,
  };
}

async function signInAndOnboard(site: string, person: Person): Promise<void> {
  const { page } = person;
  await page.goto(`${site}/sign-in`, { waitUntil: 'networkidle0' });
  await clickTestId(page, 'button-show-email');
  await typeInto(page, 'field-email', person.email);
  await typeInto(page, 'field-password', person.password);
  await clickTestId(page, 'button-email-sign-in');
  await waitForTestId(page, 'screen-onboarding');
  await typeInto(page, 'field-birth-day', '9');
  await typeInto(page, 'field-birth-month', '6');
  await typeInto(page, 'field-birth-year', '1995');
  await typeInto(page, 'field-display-name', person.displayName);
  await typeInto(page, 'field-username', person.username);
  await clickTestId(page, 'checkbox-terms');
  await clickTestId(page, 'button-create-profile');
  await waitForTestId(page, 'screen-my-needs');
  await waitForTestId(page, 'need-bar-hunger');
}

/** Waits until the element shows a number within 3 of `wanted`. Returns how long it took, or null. */
async function waitForNumber(page: Page, selector: string, wanted: number, timeout: number): Promise<number | null> {
  const started = Date.now();
  try {
    await page.waitForFunction(
      (query, target) => {
        const element = document.querySelector(query);
        return element !== null && Math.abs(Number(element.textContent) - target) <= 3;
      },
      { timeout, polling: 40 },
      selector,
      wanted,
    );
    return Date.now() - started;
  } catch {
    return null;
  }
}

async function waitForGone(page: Page, selector: string, timeout: number): Promise<boolean> {
  try {
    await page.waitForFunction((query) => document.querySelector(query) === null, { timeout, polling: 50 }, selector);
    return true;
  } catch {
    return false;
  }
}

async function exists(page: Page, selector: string, timeout: number): Promise<boolean> {
  try {
    await page.waitForSelector(selector, { visible: true, timeout });
    return true;
  } catch {
    return false;
  }
}

async function run(): Promise<number> {
  const dist = resolve(process.argv[2] ?? 'dist-live');
  const report = new Report();
  const site = await serveStatic(dist);
  const browser = await launchBrowser();
  const runId = randomBytes(3).toString('hex');
  const people: Person[] = [];

  try {
    const ana = await createPerson(browser, 'ana', runId);
    people.push(ana);
    const ben = await createPerson(browser, 'ben', runId);
    people.push(ben);

    // --- Sign in (email + password, as a store reviewer would) ----------
    await Promise.all([signInAndOnboard(site.url, ana), signInAndOnboard(site.url, ben)]);
    report.check('two people sign in with email and password and finish onboarding', true);
    report.check(
      'each sees "Live" once their channel is connected',
      (await waitForText(ana.page, 'Live — friends see your changes', 10_000)) &&
        (await waitForText(ben.page, 'Live — friends see your changes', 10_000)),
    );

    // --- Becoming friends -------------------------------------------------
    await clickTab(ben.page, '/friends');
    await waitForTestId(ben.page, 'screen-friends');

    await clickTab(ana.page, '/friends');
    await clickTestId(ana.page, 'button-add-friend');
    await typeInto(ana.page, 'field-find-user', `@${ben.username}`);
    await clickTestId(ana.page, 'button-find-user');
    await clickTestId(ana.page, 'button-send-request');
    report.check('Ana finds Ben by username and sends a request', await waitForText(ana.page, 'Request sent', 8000));

    report.check(
      'the request appears on Ben’s screen without reloading',
      await exists(ben.page, byTestId(`button-accept-${ana.username}`), 5000),
    );
    await clickTestId(ben.page, `button-accept-${ana.username}`);
    report.check('Ben accepts and sees Ana in his friends', await exists(ben.page, byTestId(`friend-card-${ana.username}`), 5000));

    await ana.page.goBack();
    await waitForTestId(ana.page, 'screen-friends');
    report.check(
      'Ben appears in Ana’s friends without reloading',
      await exists(ana.page, byTestId(`friend-card-${ben.username}`), 5000),
    );

    // --- Live needs: Ana changes, Ben watches -----------------------------
    await clickTestId(ben.page, `friend-card-${ana.username}`);
    await waitForTestId(ben.page, 'screen-friend');
    const onFriendScreen = (key: string) => `${byTestId('screen-friend')} ${byTestId(`need-value-${key}`)}`;

    await clickTab(ana.page, '/');
    await waitForTestId(ana.page, 'screen-my-needs');
    await dragAcross(ana.page, 'need-bar-hunger', 0.5, 0.9);
    const dragLatency = await waitForNumber(ben.page, onFriendScreen('hunger'), 90, 6000);
    report.check(
      `Ana drags Hunger to 90 → Ben’s screen shows it within ${LIVE_WITHIN_MS} ms`,
      dragLatency !== null && dragLatency <= LIVE_WITHIN_MS,
      dragLatency === null ? 'never arrived' : `${dragLatency} ms`,
    );

    await sleep(1100); // let the one-save-per-second limit pass
    await clickAt(ana.page, 'need-bar-fun', 0.2);
    const tapLatency = await waitForNumber(ben.page, onFriendScreen('fun'), 20, 6000);
    report.check(
      `Ana taps Fun to 20 → Ben’s screen shows it within ${LIVE_WITHIN_MS} ms`,
      tapLatency !== null && tapLatency <= LIVE_WITHIN_MS,
      tapLatency === null ? 'never arrived' : `${tapLatency} ms`,
    );

    // Several quick changes in a row: the last one must win.
    await sleep(1100);
    await clickAt(ana.page, 'need-bar-social', 0.8);
    await clickAt(ana.page, 'need-bar-social', 0.3);
    await clickAt(ana.page, 'need-bar-social', 0.65);
    const burst = await waitForNumber(ben.page, onFriendScreen('social'), 65, 6000);
    report.check('after several quick changes, Ben ends up with the last one', burst !== null, burst === null ? 'never arrived' : `${burst} ms`);

    // --- And the other way round ------------------------------------------
    await clickTab(ana.page, '/friends');
    await waitForTestId(ana.page, `friend-card-${ben.username}`);
    await ben.page.goBack();
    await clickTab(ben.page, '/');
    await waitForTestId(ben.page, 'screen-my-needs');
    await dragAcross(ben.page, 'need-bar-energy', 0.5, 0.1);
    const energyOnCard = `${byTestId(`friend-card-${ben.username}`)} [aria-label^="Energy 1"]`;
    report.check(
      'Ben changes Energy → the small bar on Ana’s friends list follows',
      await exists(ana.page, energyOnCard, LIVE_WITHIN_MS + 1000),
    );

    // --- Staying signed in ------------------------------------------------
    await ana.page.goto(`${site.url}/`, { waitUntil: 'networkidle0' });
    await waitForTestId(ana.page, 'screen-my-needs');
    const kept = await waitForNumber(ana.page, byTestId('need-value-hunger'), 90, 8000);
    report.check('after reloading, Ana is still signed in and her levels were saved', kept !== null);

    // --- Unfriending stops it ---------------------------------------------
    await clickTab(ana.page, '/friends');
    await waitForTestId(ana.page, `friend-card-${ben.username}`);
    await clickTab(ben.page, '/friends');
    await clickTestId(ben.page, `friend-card-${ana.username}`);
    await waitForTestId(ben.page, 'screen-friend');
    await clickTestId(ben.page, 'button-remove-friend');
    report.check(
      'Ben removes Ana → she is gone from his list',
      (await exists(ben.page, byTestId('screen-friends'), 5000)) &&
        (await waitForGone(ben.page, byTestId(`friend-card-${ana.username}`), 5000)),
    );
    const copies = await ben.page.$$eval(byTestId('screen-friends'), (screens) => screens.length);
    report.check('he is back on the same friends tab, not a second copy of it', copies === 1, `${copies} copies`);
    report.check(
      'and Ben disappears from Ana’s list without reloading',
      await waitForGone(ana.page, byTestId(`friend-card-${ben.username}`), 5000),
    );

    // --- An invite link and a wrong address, opened while signed in --------
    const benProfile = await adminClient().from('profiles').select('friend_code').eq('id', ben.id).single();
    await ana.page.goto(`${site.url}/invite?code=${benProfile.data?.friend_code}`, { waitUntil: 'networkidle0' });
    await waitForTestId(ana.page, 'button-invite-done');
    report.check(
      'an invite link opened while signed in shows Ben, with Block and Report',
      (await exists(ana.page, byTestId(`button-block-${ben.username}`), 8000)) &&
        (await exists(ana.page, byTestId(`button-report-${ben.username}`), 1000)) &&
        (await exists(ana.page, byTestId('button-send-request'), 1000)),
    );
    await clickTestId(ana.page, 'button-invite-done');
    await waitForTestId(ana.page, 'screen-friends');
    await waitForGone(ana.page, byTestId('button-invite-done'), 5000);
    const afterDone = (await ana.page.$$(byTestId('screen-friends'))).length;
    report.check('"Done" on the invite goes to the friends tab (one copy of it)', afterDone === 1, `${afterDone} copies`);

    const errorsBeforeWrongAddress = ana.errors.length;
    await ana.page.goto(`${site.url}/no-such-page`, { waitUntil: 'networkidle0' });
    await clickTestId(ana.page, 'button-go-home');
    await waitForTestId(ana.page, 'screen-my-needs');
    await waitForGone(ana.page, byTestId('button-go-home'), 5000);
    ana.errors.length = errorsBeforeWrongAddress; // the browser logs the 404 itself
    const afterHome = (await ana.page.$$(byTestId('screen-my-needs'))).length;
    report.check('"Go home" on a wrong address opens My needs (one copy of it)', afterHome === 1, `${afterHome} copies`);
    await clickTab(ana.page, '/friends');
    await waitForTestId(ana.page, 'screen-friends');

    // --- Report, block, unblock (people who are not friends) ---------------
    await clickTestId(ana.page, 'button-add-friend');
    await typeInto(ana.page, 'field-find-user', ben.username);
    await clickTestId(ana.page, 'button-find-user');
    await clickTestId(ana.page, `button-report-${ben.username}`);
    await waitForTestId(ana.page, 'report-form');
    await sleep(600); // the sheet slides in
    await clickTestId(ana.page, 'report-reason-spam');
    await typeInto(ana.page, 'field-report-details', 'automated check');
    await clickTestId(ana.page, 'button-send-report'); // "Also block this person" is ticked by default
    await waitForTestId(ana.page, 'report-sent');
    report.check(
      'the sheet confirms the report and says Ben is blocked',
      (await waitForText(ana.page, 'Report sent', 3000)) && (await waitForText(ana.page, 'is now blocked', 3000)),
    );
    await clickTestId(ana.page, 'button-report-done');
    await ana.page.waitForSelector(byTestId('report-sent'), { hidden: true, timeout: 8000 });
    const reports = await adminClient()
      .from('reports')
      .select('reporter_id, reported_id, reported_username, reason, details')
      .eq('reporter_id', ana.id);
    const stored = reports.data?.[0];
    report.check(
      'Ana reports Ben from the search result → the report is stored for the owner to review',
      reports.data?.length === 1 &&
        stored?.reported_id === ben.id &&
        stored?.reported_username === ben.username &&
        stored?.reason === 'spam' &&
        stored?.details === 'automated check',
      JSON.stringify(reports.data ?? reports.error),
    );
    report.check('the search result now says Ben is blocked', await waitForText(ana.page, "You've blocked this person", 5000));

    await clickTestId(ben.page, 'button-add-friend');
    await typeInto(ben.page, 'field-find-user', ana.username);
    await clickTestId(ben.page, 'button-find-user');
    report.check('Ben can no longer find Ana at all', await waitForText(ben.page, 'Nobody found', 5000));

    await ana.page.goBack();
    await clickTab(ana.page, '/me');
    await clickTestId(ana.page, 'button-blocked-people');
    await waitForTestId(ana.page, 'screen-blocked');
    await clickTestId(ana.page, `button-unblock-${ben.username}`);
    report.check('Ana unblocks Ben from Blocked people', await waitForText(ana.page, 'Nobody blocked', 5000));
    await ana.page.goBack();
    await clickTab(ana.page, '/friends');
    await waitForTestId(ana.page, 'screen-friends');

    await (await waitForTestId(ben.page, 'field-find-user')).click({ count: 3 });
    await ben.page.keyboard.press('Backspace');
    await typeInto(ben.page, 'field-find-user', ana.username);
    await clickTestId(ben.page, 'button-find-user');
    await clickTestId(ben.page, 'button-send-request');
    report.check('after the unblock Ben can find Ana and send a request', await waitForText(ben.page, 'Request sent', 8000));

    report.check(
      'the request card on Ana’s screen offers Block and Report',
      (await exists(ana.page, byTestId(`button-block-${ben.username}`), 5000)) &&
        (await exists(ana.page, byTestId(`button-report-${ben.username}`), 1000)),
    );
    await clickTestId(ana.page, `button-block-${ben.username}`);
    report.check(
      'Ana blocks Ben from the request card → the request disappears',
      await waitForGone(ana.page, byTestId(`button-accept-${ben.username}`), 5000),
    );
    const blocks = await adminClient().from('blocks').select('blocked_id').eq('blocker_id', ana.id);
    const pending = await adminClient()
      .from('friend_requests')
      .select('id', { count: 'exact', head: true })
      .or(`from_user.eq.${ana.id},to_user.eq.${ana.id}`);
    report.check(
      'the block is stored and the request is gone on the server',
      blocks.data?.length === 1 && blocks.data[0].blocked_id === ben.id && pending.count === 0,
      `${blocks.data?.length} blocks, ${pending.count} requests`,
    );

    // --- Deleting the account ---------------------------------------------
    await clickTab(ana.page, '/me');
    await clickTestId(ana.page, 'button-delete-account');
    await clickTestId(ana.page, 'button-confirm-delete');
    report.check('Ana deletes her account in the app and is signed out', await exists(ana.page, byTestId('screen-welcome'), 10_000));
    // Expected: the server refuses the sign-out call for an account that no longer exists.
    ana.errors = ana.errors.filter((text) => !/^403 POST .*\/auth\/v1\/logout/.test(text));
    const lookup = await adminClient().auth.admin.getUserById(ana.id);
    report.check('her account no longer exists on the server', lookup.data.user === null);
    const { count } = await adminClient().from('profiles').select('id', { count: 'exact', head: true }).eq('id', ana.id);
    report.check('and her profile row is gone', count === 0, `${count} rows`);

    await ana.page.goto(`${site.url}/sign-in`, { waitUntil: 'networkidle0' });
    await clickTestId(ana.page, 'button-show-email');
    await typeInto(ana.page, 'field-email', ana.email);
    await typeInto(ana.page, 'field-password', ana.password);
    const errorsBeforeBadSignIn = ana.errors.length;
    await clickTestId(ana.page, 'button-email-sign-in');
    report.check('signing in with the deleted account is refused', await waitForText(ana.page, 'Wrong email or password', 8000));
    ana.errors.length = errorsBeforeBadSignIn; // the browser logs the refused request itself

    for (const person of people) {
      const serious = person.errors.filter((text) => !/favicon/i.test(text));
      report.check(`no errors in ${person.displayName}’s browser console`, serious.length === 0, serious.slice(0, 3).join(' | '));
    }
  } catch (error) {
    report.check('the walkthrough ran to the end', false, String(error));
    if (process.env.DEBUG_CHECK) console.log((error as Error)?.stack);
    for (const person of people) {
      if (person.errors.length > 0) console.log(`${person.label} browser errors:\n  ` + person.errors.slice(0, 6).join('\n  '));
    }
  } finally {
    for (const person of people) {
      await adminClient().auth.admin.deleteUser(person.id).catch(() => undefined);
    }
    await browser.close();
    await site.close();
  }
  return report.finish();
}

process.exitCode = await run();
