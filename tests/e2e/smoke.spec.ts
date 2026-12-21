import { expect, test } from '@playwright/test';

test('the application loads into the first-launch welcome screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome to Forma' })).toBeVisible();
});
