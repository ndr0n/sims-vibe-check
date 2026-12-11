/**
 * Shared helpers for the browser checks: a tiny static file server for an
 * exported web build, a headless Chromium, and a pass/fail reporter.
 *
 * These files are .mts (ES modules) on purpose: the browser automation
 * library is ES-module only and must be loaded as is. Inside functions passed
 * to page.evaluate / handle.evaluate, do not declare named functions or
 * arrow-function variables: the script runner wraps those in a helper that
 * does not exist inside the page.
 */

import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import puppeteer, { type Browser, type ElementHandle, type Page } from 'puppeteer-core';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

/** Serves a static export the way a static host does: /friends → friends.html. */
export function serveStatic(root: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server: Server = createServer((request, response) => {
    const path = decodeURIComponent((request.url ?? '/').split('?')[0]);
    const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
    const candidates = [join(root, safe), join(root, `${safe}.html`), join(root, safe, 'index.html')];
    const file = candidates.find((candidate) => existsSync(candidate) && statSync(candidate).isFile());
    if (file) {
      response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      response.end(readFileSync(file));
      return;
    }
    const notFound = join(root, '+not-found.html');
    response.writeHead(404, { 'content-type': MIME['.html'] });
    response.end(existsSync(notFound) ? readFileSync(notFound) : 'Not found');
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

export function chromiumPath(): string {
  const candidates = [
    process.env.CHROMIUM_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  const found = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!found) throw new Error('No Chrome or Chromium found. Set CHROMIUM_PATH to its location.');
  return found;
}

export function launchBrowser(): Promise<Browser> {
  return puppeteer.launch({
    executablePath: chromiumPath(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb'],
  });
}

/** A new phone-sized page with touch input. */
export async function newPhonePage(browser: Browser): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport(PHONE);
  return page;
}

/**
 * The phone the checks pretend to be. SCREENSHOT_SIZE=store switches to
 * 430 × 932 at 3×, which gives 1290 × 2796 screenshots: the size the App
 * Store asks for (Google Play accepts it too).
 */
export const PHONE =
  process.env.SCREENSHOT_SIZE === 'store'
    ? ({ width: 430, height: 932, deviceScaleFactor: 3, isMobile: true, hasTouch: true } as const)
    : ({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } as const);

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Collects results and prints them like the other check scripts. */
export class Report {
  private failures = 0;
  private total = 0;

  check(name: string, passed: boolean, detail = ''): void {
    this.total += 1;
    if (!passed) this.failures += 1;
    console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  }

  finish(): number {
    console.log(`\n${this.total - this.failures}/${this.total} checks passed`);
    return this.failures === 0 ? 0 : 1;
  }
}

export const byTestId = (id: string) => `[data-testid="${id}"]`;

export async function waitForTestId(page: Page, id: string, timeout = 15_000): Promise<ElementHandle<Element>> {
  const handle = await page.waitForSelector(byTestId(id), { visible: true, timeout });
  if (!handle) throw new Error(`Element ${id} not found`);
  return handle;
}

export async function clickTestId(page: Page, id: string): Promise<void> {
  const handle = await waitForTestId(page, id);
  await handle.click();
}

export async function typeInto(page: Page, id: string, text: string): Promise<void> {
  const handle = await waitForTestId(page, id);
  await handle.click();
  await handle.type(text, { delay: 5 });
}

export async function textOf(page: Page, id: string): Promise<string> {
  const handle = await waitForTestId(page, id);
  return (await handle.evaluate((element) => element.textContent ?? '')).trim();
}

/** True when some visible element's text contains `text`. */
export function pageHasText(page: Page, text: string): Promise<boolean> {
  return page.evaluate((needle) => document.body.innerText.includes(needle), text);
}

export async function waitForText(page: Page, text: string, timeout = 15_000): Promise<boolean> {
  try {
    await page.waitForFunction((needle) => document.body.innerText.includes(needle), { timeout }, text);
    return true;
  } catch {
    return false;
  }
}

/** Clicks the first link or button whose accessible name or text is exactly `label`. */
export async function clickByLabel(page: Page, label: string): Promise<void> {
  const clicked = await page.evaluate((wanted) => {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>('a, button, [role="button"], [role="tab"], [role="link"]'));
    const visible = candidates.filter((element) => element.offsetParent !== null);
    const target = visible.find(
      (element) => element.getAttribute('aria-label') === wanted || (element.textContent ?? '').trim() === wanted,
    );
    if (!target) return false;
    target.click();
    return true;
  }, label);
  if (!clicked) throw new Error(`Nothing clickable labelled "${label}"`);
}

/**
 * Drags sideways across an element with the mouse, from one fraction of its
 * width to another. `beforeRelease` runs while the button is still held.
 */
export async function dragAcross(
  page: Page,
  id: string,
  from: number,
  to: number,
  beforeRelease?: () => Promise<void>,
): Promise<void> {
  const handle = await waitForTestId(page, id);
  await handle.scrollIntoView();
  const box = await handle.boundingBox();
  if (!box) throw new Error(`Element ${id} has no box`);
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * from, y);
  await page.mouse.down();
  const steps = 12;
  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(box.x + box.width * (from + ((to - from) * step) / steps), y);
    await sleep(16);
  }
  await beforeRelease?.();
  await page.mouse.up();
}

/** The same drag with a finger. */
export async function touchDragAcross(page: Page, id: string, from: number, to: number): Promise<void> {
  const handle = await waitForTestId(page, id);
  await handle.scrollIntoView();
  const box = await handle.boundingBox();
  if (!box) throw new Error(`Element ${id} has no box`);
  const y = box.y + box.height / 2;
  const touch = await page.touchscreen.touchStart(box.x + box.width * from, y);
  const steps = 12;
  for (let step = 1; step <= steps; step += 1) {
    await touch.move(box.x + box.width * (from + ((to - from) * step) / steps), y);
    await sleep(16);
  }
  await touch.end();
}

/** Taps with a finger at a fraction of an element's width. */
export async function tapAt(page: Page, id: string, fraction: number): Promise<void> {
  const handle = await waitForTestId(page, id);
  await handle.scrollIntoView();
  const box = await handle.boundingBox();
  if (!box) throw new Error(`Element ${id} has no box`);
  await page.touchscreen.tap(box.x + box.width * fraction, box.y + box.height / 2);
}

/** Switches tab by the address the tab links to ('/', '/friends', '/me'). */
export async function clickTab(page: Page, href: string): Promise<void> {
  const handle = await page.waitForSelector(`a[role="tab"][href="${href}"]`, { visible: true, timeout: 15_000 });
  if (!handle) throw new Error(`No tab for ${href}`);
  await handle.click();
}

/** Clicks at a fraction of an element's width. */
export async function clickAt(page: Page, id: string, fraction: number): Promise<void> {
  const handle = await waitForTestId(page, id);
  await handle.scrollIntoView();
  const box = await handle.boundingBox();
  if (!box) throw new Error(`Element ${id} has no box`);
  await page.mouse.click(box.x + box.width * fraction, box.y + box.height / 2);
}
