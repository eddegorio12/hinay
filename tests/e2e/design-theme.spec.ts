import { createHash } from 'node:crypto';
import { completeWelcome, openSettings } from './helpers';
import { expect, test, type Page } from '@playwright/test';
import { THEME_SCRIPT_CSP_HASH, inlineScripts } from '../../src/ui/theme/themeScript';

const MIDNIGHT = 'rgb(11, 13, 16)';
const SOFT_WHITE_BG = 'rgb(245, 247, 250)';

const html = (page: Page) => page.locator('html');
const bodyBackground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** Stops the application bundle, so only HTML, CSS and the inline theme script run. */
async function blockAppScripts(page: Page) {
  await page.route(/\/assets\/.*\.js$/, (route) => route.abort());
}

test.describe('theme follows the device by default', () => {
  test.describe('light device', () => {
    test.use({ colorScheme: 'light' });
    test('shows the light theme', async ({ page }) => {
      await page.goto('/design-system');
      await expect(page.getByRole('heading', { name: 'Hinay', level: 1 })).toBeVisible();
      await expect(html(page)).toHaveAttribute('data-theme', 'light');
      expect(await bodyBackground(page)).toBe(SOFT_WHITE_BG);
    });
  });

  test.describe('dark device', () => {
    test.use({ colorScheme: 'dark' });
    test('shows the dark theme', async ({ page }) => {
      await page.goto('/design-system');
      await expect(page.getByRole('heading', { name: 'Hinay', level: 1 })).toBeVisible();
      await expect(html(page)).toHaveAttribute('data-theme', 'dark');
      expect(await bodyBackground(page)).toBe(MIDNIGHT);
    });
  });

  test('switches live when the device scheme changes, without a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/design-system');
    await expect(page.getByRole('heading', { name: 'Hinay', level: 1 })).toBeVisible();
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await page.evaluate(() => ((window as unknown as { marker: string }).marker = 'same-document'));

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => (window as unknown as { marker?: string }).marker)).toBe(
      'same-document',
    );
  });
});

test.describe('stored choice', () => {
  // No service worker: it would serve the app scripts from its cache and defeat the block below.
  test.use({ colorScheme: 'light', serviceWorkers: 'block' });

  test('dark choice on a light device: dark before React mounts and after reload (no flash)', async ({
    page,
  }) => {
    // The saved choice comes from Settings (the database is the source of truth).
    await completeWelcome(page);
    await openSettings(page);
    await page.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('hinay.theme')))
      .toBe('{"theme":"dark","accent":"lime"}');

    // Without the app bundle, only the inline script can have set the theme.
    await blockAppScripts(page);
    await page.reload();
    await expect(page.locator('#root')).toBeEmpty();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    expect(await bodyBackground(page)).toBe(MIDNIGHT);

    // With the app: never light at any point during load, and dark afterwards.
    await page.unrouteAll();
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { seenThemes: string[] }).seenThemes = seen;
      new MutationObserver(() => {
        const theme = document.documentElement?.getAttribute('data-theme');
        if (theme && seen.at(-1) !== theme) seen.push(theme);
      }).observe(document, { attributes: true, subtree: true, childList: true });
    });
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    const seen = await page.evaluate(() => (window as unknown as { seenThemes: string[] }).seenThemes);
    expect(seen).not.toContain('light');
  });

  test('light choice on a dark device is applied by the inline script', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() =>
      localStorage.setItem('hinay.theme', JSON.stringify({ theme: 'light', accent: 'lavender' })),
    );
    await blockAppScripts(page);
    await page.goto('/design-system');
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await expect(html(page)).toHaveAttribute('data-accent', 'lavender');
    expect(await bodyBackground(page)).toBe(SOFT_WHITE_BG);
  });

  test('garbage in the mirror falls back to the device scheme', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('hinay.theme', '{oops'));
    await blockAppScripts(page);
    await page.goto('/design-system');
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await expect(html(page)).toHaveAttribute('data-accent', 'lime');
  });
});

test.describe('palette', () => {
  test.use({ colorScheme: 'dark' });

  test('dark theme surfaces use Midnight, Graphite, Soft white and Electric lime', async ({ page }) => {
    await page.goto('/design-system');
    const primary = page.getByRole('button', { name: 'Start today’s plan' });
    await expect(primary).toBeVisible();
    expect(await bodyBackground(page)).toBe(MIDNIGHT);
    const card = primary.locator('xpath=ancestor::*[contains(@class,"bg-surface")][1]');
    await expect(card).toHaveCSS('background-color', 'rgb(23, 26, 32)');
    await expect(page.getByRole('heading', { name: 'Hinay', level: 1 })).toHaveCSS(
      'color',
      'rgb(245, 247, 250)',
    );
    await expect(primary).toHaveCSS('background-color', 'rgb(196, 245, 106)');
    await expect(primary).toHaveCSS('color', MIDNIGHT);
  });

  test('a new accent applies immediately and after restart', async ({ page }) => {
    const accentVar = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim(),
      );
    await completeWelcome(page);
    await openSettings(page);
    await page.getByRole('radio', { name: 'Mint' }).click();
    await expect(page.getByRole('radio', { name: 'Mint' })).toBeChecked();
    await expect(html(page)).toHaveAttribute('data-accent', 'mint');
    await expect.poll(accentVar).toBe('#70d6b1');
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Mint' })).toBeChecked();
    await expect(html(page)).toHaveAttribute('data-accent', 'mint');
    await expect.poll(accentVar).toBe('#70d6b1');
  });
});

test('the served theme script matches the CSP hash', async ({ request }) => {
  const response = await request.get('/');
  const scripts = inlineScripts(await response.text());
  expect(scripts).toHaveLength(1);
  const hash = `sha256-${createHash('sha256')
    .update(scripts[0] ?? '', 'utf8')
    .digest('base64')}`;
  expect(hash).toBe(THEME_SCRIPT_CSP_HASH);
});
