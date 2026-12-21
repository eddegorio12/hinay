/**
 * Renders public/icons/icon.svg to the PNG sizes the web app manifest and iOS need.
 * Uses Playwright's Chromium, which the project already installs for end-to-end tests,
 * so no image-processing dependency is required.
 *
 * Usage: pnpm icons   (re-run after editing icon.svg and commit the PNGs)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const ICON_DIR = join(import.meta.dirname, '..', 'public', 'icons');
const OUTPUTS = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  // The source is full-bleed with the mark inside the safe zone, so it doubles as maskable.
  { file: 'maskable-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

const svg = readFileSync(join(ICON_DIR, 'icon.svg'), 'utf8');
const browser = await chromium.launch();
try {
  for (const { file, size } of OUTPUTS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<!doctype html><style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    await page.screenshot({ path: join(ICON_DIR, file), omitBackground: false });
    await page.close();
    console.log(`✓ ${file} (${size}×${size})`);
  }
} finally {
  await browser.close();
}
