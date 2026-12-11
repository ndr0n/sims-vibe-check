/**
 * Draws the app icon, Android adaptive icon layers, splash image and favicon
 * into assets/images, using headless Chrome.
 *
 *   npx tsx scripts/make-icons.mts
 *
 * The design is three glossy need meters at different levels on a sky-blue
 * tile (the same as src/components/AppMark.tsx). Change the colours or
 * proportions below and run it again.
 */

import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { launchBrowser } from './lib/browser.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets/images');
const STORE = join(ROOT, 'assets/store');
const APP_NAME: string = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo.name;

// The app's typeface, for the name on the Google Play banner.
const FONT_FILE = join(ROOT, 'node_modules/@expo-google-fonts/nunito/900Black/Nunito_900Black.ttf');
const LETTERING =
  `@font-face { font-family: 'Nunito'; font-weight: 900; ` +
  `src: url(data:font/ttf;base64,${readFileSync(FONT_FILE).toString('base64')}) format('truetype'); }`;

const BLUE = '#1583DC';
const BLUE_LIGHT = '#45B4FF';
const BARS = [
  { fill: 0.92, color: '#2BC45D', light: '#80DC9E' },
  { fill: 0.6, color: '#FFC41F', light: '#FFDC79' },
  { fill: 0.32, color: '#EB4D3D', light: '#F3948B' },
];

interface BarOptions {
  /** Canvas size in pixels. */
  size: number;
  /** Width of the meters as a fraction of the canvas. */
  width: number;
  /** One colour for everything (Android themed icons), or the normal colours. */
  mono?: string;
}

/** The three meters, centred, as SVG. */
function meters({ size, width, mono }: BarOptions): string {
  const inner = size * width;
  const height = inner * 0.2;
  const gap = inner * 0.13;
  const total = BARS.length * height + (BARS.length - 1) * gap;
  const left = (size - inner) / 2;
  const top = (size - total) / 2;
  return BARS.map((bar, index) => {
    const y = top + index * (height + gap);
    const radius = height / 2;
    const filled = inner * bar.fill;
    if (mono) {
      return (
        `<rect x="${left}" y="${y}" width="${inner}" height="${height}" rx="${radius}" fill="${mono}" fill-opacity="0.35"/>` +
        `<rect x="${left}" y="${y}" width="${filled}" height="${height}" rx="${radius}" fill="${mono}"/>`
      );
    }
    // A fill that is lighter at the top, with a strip of shine along it.
    const shineHeight = height * 0.24;
    return (
      `<defs><linearGradient id="bar${index}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${bar.light}"/><stop offset="1" stop-color="${bar.color}"/></linearGradient></defs>` +
      `<rect x="${left}" y="${y}" width="${inner}" height="${height}" rx="${radius}" fill="#FFFFFF" fill-opacity="0.3"/>` +
      `<rect x="${left}" y="${y}" width="${filled}" height="${height}" rx="${radius}" fill="url(#bar${index})"/>` +
      `<rect x="${left + height * 0.3}" y="${y + height * 0.12}" width="${filled - height * 0.6}" height="${shineHeight}" ` +
      `rx="${shineHeight / 2}" fill="#FFFFFF" fill-opacity="0.32"/>`
    );
  }).join('');
}

function background(size: number, radius = 0): string {
  return (
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0.35" y2="1">` +
    `<stop offset="0" stop-color="${BLUE_LIGHT}"/><stop offset="1" stop-color="${BLUE}"/></linearGradient></defs>` +
    `<rect width="${size}" height="${size}" rx="${radius}" fill="url(#g)"/>`
  );
}

function svg(size: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`;
}

/** Google Play's wide banner: the icon tile on the left, the app's name beside it. */
function featureGraphic(width: number, height: number): string {
  const tile = height * 0.52;
  const x = width * 0.1;
  const y = (height - tile) / 2;
  const name = APP_NAME.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0.35" y2="1">` +
    `<stop offset="0" stop-color="${BLUE_LIGHT}"/><stop offset="1" stop-color="${BLUE}"/></linearGradient></defs>` +
    `<rect width="${width}" height="${height}" fill="url(#g)"/>` +
    `<svg x="${x}" y="${y}" width="${tile}" height="${tile}" viewBox="0 0 ${tile} ${tile}">` +
    `<rect width="${tile}" height="${tile}" rx="${tile * 0.26}" fill="#FFFFFF" fill-opacity="0.16"/>` +
    meters({ size: tile, width: 0.6 }) +
    `</svg>` +
    `<text x="${x + tile + width * 0.05}" y="${height / 2}" dominant-baseline="central" fill="#FFFFFF" ` +
    `font-family="Nunito, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="900" ` +
    `font-size="${height * 0.2}">${name}</text>` +
    `</svg>`
  );
}

const IMAGES: { file: string; size: number; transparent: boolean; body: (size: number) => string }[] = [
  // App Store / default icon: square, no transparency (iOS rounds the corners itself).
  { file: 'icon.png', size: 1024, transparent: false, body: (size) => background(size) + meters({ size, width: 0.58 }) },
  // Android adaptive icon: the launcher crops the layers to its own shape, so
  // the drawing stays inside the middle two thirds.
  { file: 'android-icon-background.png', size: 1024, transparent: false, body: (size) => background(size) },
  { file: 'android-icon-foreground.png', size: 1024, transparent: true, body: (size) => meters({ size, width: 0.42 }) },
  { file: 'android-icon-monochrome.png', size: 1024, transparent: true, body: (size) => meters({ size, width: 0.42, mono: '#FFFFFF' }) },
  // Shown centred on the blue splash background while the app starts.
  { file: 'splash-icon.png', size: 512, transparent: true, body: (size) => meters({ size, width: 0.86 }) },
  // Browser tab icon for the website.
  { file: 'favicon.png', size: 96, transparent: true, body: (size) => background(size, size * 0.26) + meters({ size, width: 0.6 }) },
];

mkdirSync(OUT, { recursive: true });
const browser = await launchBrowser();
try {
  for (const image of IMAGES) {
    const page = await browser.newPage();
    await page.setViewport({ width: image.size, height: image.size, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;background:transparent">${svg(image.size, image.body(image.size))}</body></html>`,
    );
    await page.screenshot({
      path: join(OUT, image.file) as `${string}.png`,
      omitBackground: image.transparent,
      clip: { x: 0, y: 0, width: image.size, height: image.size },
    });
    await page.close();
    console.log(`wrote assets/images/${image.file} (${image.size}×${image.size})`);
  }
  // Store listing graphics for Google Play (Apple takes the icon from the build).
  mkdirSync(STORE, { recursive: true });
  const storeImages = [
    { file: 'google-play-icon-512.png', width: 512, height: 512, markup: svg(512, background(512) + meters({ size: 512, width: 0.58 })) },
    { file: 'google-play-feature-1024x500.png', width: 1024, height: 500, markup: featureGraphic(1024, 500) },
  ];
  for (const image of storeImages) {
    const page = await browser.newPage();
    await page.setViewport({ width: image.width, height: image.height, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><html><head><style>${LETTERING}</style></head><body style="margin:0">${image.markup}</body></html>`,
    );
    // Wait for the app's typeface, so the name is not drawn in a stand-in.
    await page.evaluate(async () => {
      await document.fonts.load("900 40px 'Nunito'");
      await document.fonts.ready;
    });
    await page.screenshot({
      path: join(STORE, image.file) as `${string}.png`,
      clip: { x: 0, y: 0, width: image.width, height: image.height },
    });
    await page.close();
    console.log(`wrote assets/store/${image.file} (${image.width}×${image.height})`);
  }
} finally {
  await browser.close();
}
