import { expect, test } from '@playwright/test';
import { completeWelcome, openSettings } from './helpers';

test.beforeEach(async ({ page }) => {
  await completeWelcome(page);
  await openSettings(page);
});

test('theme, accent, units and language changes apply and persist after reload', async ({ page }) => {
  const html = page.locator('html');

  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByRole('radio', { name: 'Mint' }).click();
  await expect(html).toHaveAttribute('data-accent', 'mint');
  await page.getByRole('radio', { name: /Imperial/ }).click();
  await page.getByRole('radio', { name: 'Filipino' }).click();
  await expect(html).toHaveAttribute('lang', 'fil');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Ngayon' })).toBeVisible();

  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(html).toHaveAttribute('data-accent', 'mint');
  await expect(html).toHaveAttribute('lang', 'fil');
  await expect(page.getByRole('radio', { name: /Imperial/ })).toBeChecked();
});

test('explicit dark theme wins over a light device on reopen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('settings are reachable from every primary section', async ({ page }) => {
  for (const path of ['/', '/train', '/meals', '/plan', '/progress']) {
    await page.goto(path);
    await openSettings(page);
  }
});

test('shows storage protection status and backup state', async ({ page }) => {
  await expect(page.getByTestId('storage-status')).toBeVisible();
  await expect(page.getByTestId('last-backup')).toHaveText("You haven't made a backup yet.");
  await expect(page.getByTestId('install-section')).toBeVisible();
});
