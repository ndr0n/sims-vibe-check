/**
 * Walks through the whole app in a real (headless) browser, using the demo
 * backend, and saves screenshots.
 *
 *   EXPO_PUBLIC_DEMO=1 npx expo export --platform web --output-dir dist-demo
 *   npx tsx scripts/web-demo-check.mts dist-demo [screenshot-folder]
 */

import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Page } from 'puppeteer-core';

import {
  Report,
  byTestId,
  clickAt,
  clickTab,
  clickTestId,
  dragAcross,
  launchBrowser,
  newPhonePage,
  pageHasText,
  serveStatic,
  sleep,
  tapAt,
  textOf,
  touchDragAcross,
  typeInto,
  waitForTestId,
  waitForText,
} from './lib/browser.mjs';

async function run(): Promise<number> {
  const dist = resolve(process.argv[2] ?? 'dist-demo');
  const shots = process.argv[3] ? resolve(process.argv[3]) : null;
  if (shots) mkdirSync(shots, { recursive: true });

  const report = new Report();
  const site = await serveStatic(dist);
  const browser = await launchBrowser();
  const errors: string[] = [];

  const shoot = async (page: Page, name: string) => {
    if (!shots) return;
    await sleep(350); // let bar animations settle
    await page.screenshot({ path: join(shots, `${name}.png`) as `${string}.png` });
  };

  try {
    const page = await newPhonePage(browser);
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    // Answer "are you sure?" dialogs with yes.
    page.on('dialog', (dialog) => void dialog.accept());

    // --- Sign-in and onboarding ---------------------------------------
    await page.goto(`${site.url}/`, { waitUntil: 'networkidle0' });
    await waitForTestId(page, 'screen-sign-in');
    report.check('a signed-out visitor lands on the sign-in screen', page.url().endsWith('/sign-in'), page.url());
    await shoot(page, '01-sign-in');

    await clickTestId(page, 'button-demo-sign-in');
    await waitForTestId(page, 'screen-onboarding');
    report.check('signing in without a profile opens onboarding', true);

    const createDisabled = async () =>
      (await waitForTestId(page, 'button-create-profile')).evaluate(
        (element) => element.getAttribute('aria-disabled') === 'true',
      );
    report.check('"Create my profile" is disabled until the form is complete', await createDisabled());

    await typeInto(page, 'field-birth-day', '14');
    await typeInto(page, 'field-birth-month', '03');
    await typeInto(page, 'field-birth-year', '1998');
    await typeInto(page, 'field-display-name', 'Riley');
    await typeInto(page, 'field-username', 'Riley_01');
    const username = await (await waitForTestId(page, 'field-username')).evaluate(
      (element) => (element as HTMLInputElement).value,
    );
    report.check('usernames are lower-cased as you type', username === 'riley_01', username);
    report.check('still disabled before accepting the terms', await createDisabled());
    await clickTestId(page, 'checkbox-terms');
    await shoot(page, '02-onboarding');
    await clickTestId(page, 'button-create-profile');

    // --- My needs -------------------------------------------------------
    await waitForTestId(page, 'screen-my-needs');
    report.check('creating a profile opens "My needs"', true);
    await waitForTestId(page, 'need-bar-hunger');
    await sleep(600);
    await shoot(page, '03-my-needs');

    let hungerWhileDragging = NaN;
    await dragAcross(page, 'need-bar-hunger', 0.5, 0.9, async () => {
      hungerWhileDragging = Number(await textOf(page, 'need-value-hunger'));
    });
    await sleep(300);
    const hunger = Number(await textOf(page, 'need-value-hunger'));
    report.check(
      'the number follows the bar while it is being dragged',
      Math.abs(hungerWhileDragging - 90) <= 3,
      `hunger mid-drag = ${hungerWhileDragging}`,
    );
    report.check('dragging a bar with the mouse sets its level', Math.abs(hunger - 90) <= 3, `hunger = ${hunger}`);

    await touchDragAcross(page, 'need-bar-energy', 0.6, 0.15);
    await sleep(300);
    const energy = Number(await textOf(page, 'need-value-energy'));
    report.check('dragging a bar with a finger sets its level', Math.abs(energy - 15) <= 3, `energy = ${energy}`);

    await clickAt(page, 'need-bar-fun', 0.3);
    await sleep(300);
    const fun = Number(await textOf(page, 'need-value-fun'));
    report.check('tapping a bar jumps to that level', Math.abs(fun - 30) <= 3, `fun = ${fun}`);

    await tapAt(page, 'need-bar-hygiene', 0.45);
    await sleep(300);
    const hygiene = Number(await textOf(page, 'need-value-hygiene'));
    report.check('tapping with a finger works too', Math.abs(hygiene - 45) <= 3, `hygiene = ${hygiene}`);

    await dragAcross(page, 'need-bar-social', 0.5, 1.4);
    await sleep(300);
    const social = Number(await textOf(page, 'need-value-social'));
    report.check('dragging past the end stops at 100', social === 100, `social = ${social}`);

    const saved = await waitForText(page, 'Live — friends see your changes', 8000);
    report.check('the status line returns to "Live" after saving', saved, await textOf(page, 'sync-status'));
    await shoot(page, '04-my-needs-edited');

    // --- Friends --------------------------------------------------------
    await clickTab(page, '/friends');
    await waitForTestId(page, 'screen-friends');
    await waitForTestId(page, 'friend-card-maya');
    const cardCount = () => page.$$eval('[data-testid^="friend-card-"]', (cards) => cards.length);
    report.check('the friends list shows the six sample friends', (await cardCount()) === 6, `${await cardCount()} cards`);
    report.check('an incoming friend request is shown', (await page.$(byTestId('button-accept-noor'))) !== null);
    await shoot(page, '05-friends');

    const before = await page.$$eval('[data-testid^="friend-card-"]', (cards) =>
      cards.map((card) => (card as HTMLElement).innerText).join('|'),
    );
    await sleep(6500);
    const after = await page.$$eval('[data-testid^="friend-card-"]', (cards) =>
      cards.map((card) => (card as HTMLElement).innerText).join('|'),
    );
    report.check('friends’ levels change on screen without reloading', before !== after);

    report.check(
      'the request card offers Block and Report',
      (await page.$(byTestId('button-block-noor'))) !== null && (await page.$(byTestId('button-report-noor'))) !== null,
    );
    await clickTestId(page, 'button-accept-noor');
    await waitForTestId(page, 'friend-card-noor');
    report.check('accepting a request adds the friend', (await cardCount()) === 7, `${await cardCount()} cards`);

    // --- One friend -----------------------------------------------------
    await clickTestId(page, 'friend-card-maya');
    await waitForTestId(page, 'screen-friend');
    // The tab underneath stays in the page, so look inside the friend screen only.
    const friendBars = byTestId('screen-friend') + ' [data-testid^="need-bar-"]';
    await page.waitForSelector(friendBars, { visible: true, timeout: 15_000 });
    const friendBarRoles = await page.$$eval(friendBars, (bars) => bars.map((bar) => bar.getAttribute('role')));
    report.check('opening a friend shows their eight needs', friendBarRoles.length === 8, friendBarRoles.length + ' bars');
    report.check(
      'a friend’s bars are read-only',
      friendBarRoles.every((role) => role === 'progressbar'),
      'roles = ' + [...new Set(friendBarRoles)].join(', '),
    );
    await shoot(page, '06-friend');
    await page.goBack();
    await waitForTestId(page, 'screen-friends');

    // --- Add a friend ---------------------------------------------------
    await clickTestId(page, 'button-add-friend');
    await waitForTestId(page, 'screen-add-friend');
    await typeInto(page, 'field-find-user', 'nobody_here');
    await clickTestId(page, 'button-find-user');
    report.check('searching for an unknown username says nobody was found', await waitForText(page, 'Nobody found'));
    await (await waitForTestId(page, 'field-find-user')).click({ count: 3 });
    await page.keyboard.press('Backspace');
    await typeInto(page, 'field-find-user', '@Sam');
    await clickTestId(page, 'button-find-user');
    await waitForTestId(page, 'button-send-request');
    await shoot(page, '07-add-friend');
    await clickTestId(page, 'button-send-request');
    report.check('sending a request shows it as sent', await waitForText(page, 'Request sent'));
    await page.goBack();
    await waitForTestId(page, 'screen-friends');
    await waitForTestId(page, 'friend-card-sam', 10_000);
    report.check('when they accept, they appear in the list without reloading', (await cardCount()) === 8);

    // --- Report and block ---------------------------------------------
    await clickTestId(page, 'friend-card-leo');
    await waitForTestId(page, 'screen-friend');
    await clickTestId(page, 'button-report-leo');
    await waitForTestId(page, 'report-form');
    await sleep(600); // the sheet slides in
    const sendDisabled = await (await waitForTestId(page, 'button-send-report')).evaluate(
      (element) => element.getAttribute('aria-disabled') === 'true',
    );
    report.check('a report cannot be sent without choosing a reason', sendDisabled);
    await clickTestId(page, 'report-reason-harassment');
    await clickTestId(page, 'checkbox-also-block'); // report only, keep the friend for now
    await shoot(page, '07b-report');
    await clickTestId(page, 'button-send-report');
    await waitForTestId(page, 'report-sent');
    report.check(
      'the sheet itself confirms that the report was sent',
      (await pageHasText(page, 'Report sent')) && !(await pageHasText(page, 'is now blocked')),
    );
    await clickTestId(page, 'button-report-done');
    await page.waitForSelector(byTestId('report-sent'), { hidden: true, timeout: 8000 });
    report.check('closing it keeps the friend, who was not blocked', (await page.$(byTestId('screen-friend'))) !== null);

    // Report again, this time leaving "Also block this person" ticked (the default).
    await clickTestId(page, 'button-report-leo');
    await waitForTestId(page, 'report-form');
    await sleep(600);
    await clickTestId(page, 'report-reason-spam');
    await clickTestId(page, 'button-send-report');
    await waitForTestId(page, 'report-sent');
    await sleep(500); // the friend underneath has gone by now; the confirmation must stay
    report.check(
      'reporting with "Also block" stays open and says the person is blocked',
      (await page.$(byTestId('report-sent'))) !== null && (await pageHasText(page, 'Leo is now blocked')),
    );
    await shoot(page, '07c-report-sent');
    await clickTestId(page, 'button-report-done');
    await page.waitForSelector(byTestId('screen-friend'), { hidden: true, timeout: 8000 });
    await page.waitForFunction((selector) => document.querySelector(selector) === null, { timeout: 8000 }, byTestId('friend-card-leo'));
    report.check(
      'it then returns to the friends tab (one copy of it), without the blocked friend',
      (await page.$$(byTestId('screen-friends'))).length === 1 && (await cardCount()) === 7,
      `${(await page.$$(byTestId('screen-friends'))).length} copies, ${await cardCount()} cards`,
    );

    // The Block button on its own.
    await clickTestId(page, 'friend-card-jonas_k');
    await waitForTestId(page, 'screen-friend');
    await clickTestId(page, 'button-block-jonas_k');
    await page.waitForSelector(byTestId('screen-friend'), { hidden: true, timeout: 8000 });
    await page.waitForFunction((selector) => document.querySelector(selector) === null, { timeout: 8000 }, byTestId('friend-card-jonas_k'));
    report.check(
      'the Block button on a friend removes them from the list',
      (await page.$$(byTestId('screen-friends'))).length === 1 && (await cardCount()) === 6,
      `${await cardCount()} cards`,
    );

    await clickTab(page, '/me');
    await waitForTestId(page, 'screen-profile');
    await clickTestId(page, 'button-blocked-people');
    await waitForTestId(page, 'screen-blocked');
    report.check(
      'both are listed under Blocked people',
      (await page.$(byTestId('button-unblock-leo'))) !== null && (await page.$(byTestId('button-unblock-jonas_k'))) !== null,
    );
    await clickTestId(page, 'button-unblock-leo');
    await page.waitForSelector(byTestId('button-unblock-leo'), { hidden: true, timeout: 8000 });
    await clickTestId(page, 'button-unblock-jonas_k');
    report.check('unblocking empties the list', await waitForText(page, 'Nobody blocked', 8000));
    await page.goBack();

    // --- Profile --------------------------------------------------------
    await waitForTestId(page, 'screen-profile');
    report.check('the profile shows the friend code', (await textOf(page, 'friend-code')) === 'DEMQ-2345');
    await clickTestId(page, 'button-toggle-qr');
    await page.waitForSelector('svg path', { timeout: 5000 });
    report.check('the QR code is drawn', true);
    await shoot(page, '08-profile');

    await clickTestId(page, 'button-edit-profile');
    await waitForTestId(page, 'screen-edit-profile');
    await typeInto(page, 'field-display-name', ' K');
    await clickTestId(page, 'button-save-profile');
    await waitForTestId(page, 'screen-profile');
    report.check('editing the profile updates the name', await waitForText(page, 'Riley K'));

    // --- Dark mode ------------------------------------------------------
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await clickTab(page, '/');
    await waitForTestId(page, 'screen-my-needs');
    await shoot(page, '09-my-needs-dark');
    await clickTab(page, '/friends');
    await waitForTestId(page, 'screen-friends');
    await shoot(page, '10-friends-dark');
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);

    // --- Delete account -------------------------------------------------
    await clickTab(page, '/me');
    await clickTestId(page, 'button-delete-account');
    await waitForTestId(page, 'screen-delete-account');
    await shoot(page, '11-delete-account');
    await clickTestId(page, 'button-confirm-delete');
    await waitForTestId(page, 'screen-sign-in');
    report.check('deleting the account returns to sign-in', true);

    // --- Public pages (no sign-in) ---------------------------------------
    for (const [path, text] of [
      ['/legal/privacy', 'Privacy policy'],
      ['/legal/terms', 'Terms of use'],
      ['/legal/delete-account', 'What is deleted'],
      ['/welcome', 'Only people you accept'],
    ] as const) {
      await page.goto(`${site.url}${path}`, { waitUntil: 'networkidle0' });
      report.check(`${path} opens without signing in`, await waitForText(page, text, 8000));
    }
    await page.goto(`${site.url}/invite?code=SAMR2345`, { waitUntil: 'networkidle0' });
    await waitForTestId(page, 'screen-invite');
    report.check('an invite link shows the friend code to a signed-out visitor', await pageHasText(page, 'SAMR-2345'));
    await shoot(page, '12-invite');
    await page.goto(`${site.url}/invite?code=nope`, { waitUntil: 'networkidle0' });
    report.check('a broken invite link says so', await waitForText(page, "isn't valid", 8000));
    const errorsBefore = errors.length;
    const missing = await page.goto(`${site.url}/no-such-page`, { waitUntil: 'networkidle0' });
    report.check('unknown addresses show the not-found page', missing?.status() === 404 && (await pageHasText(page, 'Nothing here')));
    errors.length = errorsBefore; // the browser logs that 404 itself; it is the point of the check

    // --- Too young --------------------------------------------------------
    await page.goto(`${site.url}/sign-in`, { waitUntil: 'networkidle0' });
    await clickTestId(page, 'button-demo-sign-in');
    await waitForTestId(page, 'screen-onboarding');
    await typeInto(page, 'field-birth-day', '1');
    await typeInto(page, 'field-birth-month', '1');
    await typeInto(page, 'field-birth-year', String(new Date().getFullYear() - 10));
    await typeInto(page, 'field-display-name', 'Kid');
    await typeInto(page, 'field-username', 'kid_01');
    await clickTestId(page, 'checkbox-terms');
    await clickTestId(page, 'button-create-profile');
    await waitForTestId(page, 'screen-sign-in');
    await sleep(300);
    const blocked = (await page.$(byTestId('button-demo-sign-in'))) === null;
    report.check('someone under 13 is signed out and cannot sign in again', blocked && (await pageHasText(page, 'or older to use')));

    const serious = errors.filter((text) => !/favicon|Download the React DevTools/i.test(text));
    report.check('no errors in the browser console', serious.length === 0, serious.slice(0, 3).join(' | '));
  } catch (error) {
    report.check('the walkthrough ran to the end', false, String(error));
    if (process.env.DEBUG_CHECK) console.log((error as Error)?.stack);
    if (errors.length > 0) console.log('Browser errors:\n  ' + errors.slice(0, 8).join('\n  '));
  } finally {
    await browser.close();
    await site.close();
  }
  return report.finish();
}

process.exitCode = await run();
