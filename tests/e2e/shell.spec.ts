import { expect, test } from '@playwright/test';
import { completeWelcome, SECTIONS } from './helpers';

test.describe('first launch', () => {
  test('shows the welcome screen once, with the adult notice and one primary action', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByTestId('adult-notice')).toContainText('adults aged 18 and over');
    await expect(page.getByRole('radiogroup', { name: 'Language' })).toBeVisible();

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await expect(page).not.toHaveURL(/welcome/);
  });

  test.describe('on a device that prefers Filipino', () => {
    test.use({ locale: 'fil-PH' });
    test('preselects Filipino', async ({ page }) => {
      await page.goto('/');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Maligayang pagdating sa Hinay' }),
      ).toBeVisible();
      await expect(page.getByRole('radio', { name: 'Filipino' })).toBeChecked();
      await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
    });
  });
});

test.describe('navigation', () => {
  test.beforeEach(async ({ page }) => completeWelcome(page));

  test('moves between all five sections and marks the current one', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const section of SECTIONS) {
      await nav.getByRole('link', { name: section.en }).click();
      await expect(page.getByRole('heading', { level: 1, name: section.en })).toBeVisible();
      await expect(nav.getByRole('link', { name: section.en })).toHaveAttribute('aria-current', 'page');
    }
  });

  test('keeps the screen on reload and supports back navigation', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('link', { name: 'Plan' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Plan' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Plan' })).toBeVisible();

    await nav.getByRole('link', { name: 'Today' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await nav.getByRole('link', { name: 'Train' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Train' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  });

  test('deep links open the right screen', async ({ page }) => {
    await page.goto('/progress');
    await expect(page.getByRole('heading', { level: 1, name: 'Progress' })).toBeVisible();
  });

  test('unknown addresses show not-found with a way back to Today', async ({ page }) => {
    await page.goto('/does-not-exist');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to Today' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  });

  test('keyboard users can navigate and land on the new heading', async ({ page }) => {
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Meals' });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Meals' })).toBeFocused();
  });

  test('each section shows a one-sentence empty state', async ({ page }) => {
    for (const section of SECTIONS) {
      await page.goto(section.path);
      const main = page.locator('main');
      await expect(main.getByRole('heading', { level: 1, name: section.en })).toBeVisible();
      await expect(main.getByText(/will appear here/)).toBeVisible();
      // At most one primary action is allowed; until plans exist there are none.
      await expect(main.getByRole('button')).toHaveCount(0);
    }
  });
});

test.describe('navigation placement', () => {
  test('is a bottom bar on a phone-sized screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await completeWelcome(page);
    const box = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
    expect(box!.y + box!.height).toBeGreaterThanOrEqual(779);
    expect(box!.width).toBe(360);
  });

  test('is a side rail on a desktop-sized screen, same sections in the same order', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await completeWelcome(page);
    const nav = page.getByRole('navigation', { name: 'Main' });
    const box = await nav.boundingBox();
    expect(box!.x).toBe(0);
    expect(box!.height).toBeGreaterThanOrEqual(799);
    await expect(nav.getByRole('link')).toHaveText(SECTIONS.map((s) => s.en));
  });
});

test.describe('in Filipino', () => {
  test('every section and its empty state are translated', async ({ page }) => {
    await completeWelcome(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: 'Filipino' }).click();
    await expect(page.getByRole('radio', { name: 'Filipino' })).toBeChecked();
    for (const section of SECTIONS) {
      await page.goto(section.path);
      await expect(page.getByRole('heading', { level: 1, name: section.fil })).toBeVisible();
      await expect(page.locator('main')).toContainText('Lalabas dito');
    }
  });
});

test('every screen has at most one primary action', async ({ page }) => {
  // Primary style = accent fill; the skip link shares it but is hidden until focused.
  const visiblePrimaries = () =>
    page.locator('.bg-accent.text-on-accent:not([href="#main"])').filter({ visible: true }).count();
  await page.goto('/');
  expect(await visiblePrimaries(), 'welcome').toBeLessThanOrEqual(1);
  await completeWelcome(page);
  for (const path of ['/', '/train', '/meals', '/plan', '/progress', '/settings', '/missing']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await visiblePrimaries(), path).toBeLessThanOrEqual(1);
  }
});
