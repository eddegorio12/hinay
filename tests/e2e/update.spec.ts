import { expect, test } from '@playwright/test';
import { startStaticServer } from './static-server';

/**
 * "Deploys" two releases in sequence on one origin and checks the update flow
 * (offline-pwa spec: user-controlled updates). Playwright cannot intercept the
 * browser's own service-worker update check, so this test serves the production
 * build itself and switches what it serves mid-test.
 */
test('a new version is offered, not forced, and keeps user data', async ({ page }, testInfo) => {
  // One fixed port, so run once: on the desktop Chromium project.
  test.skip(testInfo.project.name !== 'chromium', 'Service-worker update flow is verified in Chromium');
  const server = await startStaticServer(4180);
  let release: 'current' | 'next' = 'current';
  server.transform = (path, file) =>
    release === 'next' && path === '/sw.js'
      ? Buffer.concat([file, Buffer.from('\n// next release\n')])
      : file;
  try {
    await page.goto(`${server.url}/`);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: 'Light' }).click();
    await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    // Deploy the next release, then let the browser check for it.
    release = 'next';
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });

    await expect(page.getByText('An update is available.').first()).toBeVisible({ timeout: 15_000 });
    // Not forced: nothing reloads, and the screen stays where the user is.
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await page.waitForTimeout(1_000);
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

    const reloaded = page.waitForEvent('framenavigated');
    await page.getByRole('button', { name: 'Update now' }).click();
    await reloaded;
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    // The new worker is now in control.
    expect(
      await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting ?? null),
    ).toBeNull();
  } finally {
    await server.close();
  }
});
