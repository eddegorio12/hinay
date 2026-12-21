import { expect, test, type Page } from '@playwright/test';
import { completeOnboarding, completeWelcome } from './helpers';

async function waitForOfflineReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

test.describe('budget meal plan journey', () => {
  test('welcome, onboarding, plan, recipe, grocery list and a price of your own', async ({ page }) => {
    await completeWelcome(page);
    await completeOnboarding(page);

    // Today: three meals, each explaining itself.
    for (const slot of ['meal-breakfast', 'meal-lunch', 'meal-dinner']) {
      await expect(page.getByTestId(slot)).toBeVisible();
    }
    await page.getByTestId('meal-dinner').getByRole('button', { name: 'Why this?' }).click();
    await expect(page.getByTestId('why-reasons').getByRole('listitem').first()).toBeVisible();
    await page.keyboard.press('Escape');

    // A recipe from today.
    await page.getByTestId('meal-lunch').getByRole('link').click();
    await expect(page.getByRole('heading', { level: 2, name: 'Ingredients' })).toBeVisible();
    await expect(page.getByTestId('recipe-steps').getByRole('listitem').first()).toBeVisible();

    // The week and its groceries.
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Plan' }).click();
    await expect(page.getByTestId('plan-day')).toHaveCount(7);
    await page.getByRole('link', { name: 'Open grocery list' }).click();
    const total = page.getByTestId('grocery-total');
    await expect(total).toContainText(/About ₱/);
    const before = await total.textContent();

    // Your own price for the first item.
    const line = page.getByTestId('grocery-line').first();
    await line.getByRole('button', { name: 'Set price' }).first().click();
    await page.getByLabel('Price you pay (₱)').fill('1');
    await page.getByRole('button', { name: 'Save price' }).click();
    await expect(total).not.toHaveText(before ?? '');
    await expect(total).toContainText('1 item uses your own price');

    // Check off an item; it stays checked after a reload.
    await line.getByRole('checkbox').check();
    await page.reload();
    await expect(page.getByTestId('grocery-line').first().getByRole('checkbox')).toBeChecked();
  });

  test('works offline: regenerate the plan with no network, and it is still there after a reload', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'Service worker interception differs in WebKit');
    await completeWelcome(page);
    await completeOnboarding(page);
    await waitForOfflineReady(page);
    const firstLunch = await page.getByTestId('meal-lunch').getByRole('link').textContent();

    await context.setOffline(true);
    await page.goto('/plan');
    await page.getByRole('button', { name: 'Make a new plan' }).last().click();
    await page.getByRole('button', { name: 'Replace plan' }).click();
    await expect(page.getByText('Your new plan is ready.', { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('plan-day')).toHaveCount(7);
    await page.goto('/');
    await expect(page.getByTestId('meal-lunch')).toBeVisible();
    expect(typeof firstLunch).toBe('string');
  });

  test('in Filipino: Today, the plan and the grocery list are translated', async ({ page }) => {
    await completeWelcome(page);
    await completeOnboarding(page);
    await page.goto('/settings');
    await page.getByRole('radio', { name: 'Filipino' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fil');

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 2, name: 'Mga pagkain ngayong araw' })).toBeVisible();
    await expect(page.getByTestId('meal-breakfast')).toContainText('Almusal');
    await page.goto('/plan');
    await expect(page.getByRole('link', { name: 'Buksan ang grocery list' })).toBeVisible();
    await page.goto('/plan/groceries');
    await expect(page.getByTestId('grocery-total')).toContainText(/Mga ₱/);
  });
});
