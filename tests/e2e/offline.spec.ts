import { expect, test, type Page } from '@playwright/test';
import { completeWelcome, openSettings, SECTIONS } from './helpers';

/** Waits until the service worker is active and controls the page (one reload after install). */
async function waitForOfflineReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

test.describe('offline', () => {
  // Service workers are not available to WebKit under Playwright's desktop project on all platforms.
  test.skip(({ browserName }) => browserName === 'webkit', 'Service worker interception differs in WebKit');

  test('after one visit, every foundation screen works with no network', async ({ page, context }) => {
    await completeWelcome(page);
    await waitForOfflineReady(page);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const section of SECTIONS) {
      await nav.getByRole('link', { name: section.en }).click();
      await expect(page.getByRole('heading', { level: 1, name: section.en })).toBeVisible();
    }

    await openSettings(page);
    await page.getByRole('button', { name: 'Create backup' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Delete all data' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();

    // A deep link opened offline still resolves through the cached app shell.
    await page.goto('/plan');
    await expect(page.getByRole('heading', { level: 1, name: 'Plan' })).toBeVisible();
  });

  test('a repeat visit loads the app from the device, not the network', async ({ page }) => {
    await completeWelcome(page);
    await waitForOfflineReady(page);
    const fromNetwork: string[] = [];
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (url.pathname.startsWith('/assets/') && !response.fromServiceWorker())
        fromNetwork.push(url.pathname);
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    expect(fromNetwork).toEqual([]);
  });
});
