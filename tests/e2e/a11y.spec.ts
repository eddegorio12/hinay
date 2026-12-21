import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { completeOnboarding, completeWelcome, openSettings } from './helpers';

const ROUTES = ['/', '/train', '/meals', '/plan', '/progress', '/settings', '/not-a-page'];

async function seriousViolations(page: Page) {
  // Check the settled screen, not a frame of an opening animation.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  // Section changes fade in with a JavaScript animation, which getAnimations() does not report.
  await page.waitForFunction(() =>
    [...document.querySelectorAll('main > *')].every((el) => getComputedStyle(el).opacity === '1'),
  );
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

async function setLanguage(page: Page, language: 'English' | 'Filipino') {
  await page.goto('/settings');
  await page.getByRole('radio', { name: language }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', language === 'English' ? 'en' : 'fil');
}

test.describe('automated accessibility checks', () => {
  test('welcome screen', async ({ page }) => {
    for (const scheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/welcome');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await seriousViolations(page), `welcome (${scheme})`).toEqual([]);
    }
  });

  for (const language of ['English', 'Filipino'] as const) {
    for (const scheme of ['dark', 'light'] as const) {
      test(`every screen in ${language}, ${scheme} theme`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await completeWelcome(page);
        await setLanguage(page, language);
        for (const route of ROUTES) {
          await page.goto(route);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          expect(await seriousViolations(page), `${route} (${language}, ${scheme})`).toEqual([]);
        }
      });
    }
  }

  for (const scheme of ['dark', 'light'] as const) {
    test(`meal-plan screens with a plan, ${scheme} theme`, async ({ page }) => {
      test.slow(); // Onboarding plus ten scans.
      await page.emulateMedia({ colorScheme: scheme });
      await completeWelcome(page);
      await page.goto('/onboarding/goal');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await seriousViolations(page), `/onboarding/goal (${scheme})`).toEqual([]);
      await completeOnboarding(page);
      for (const route of [
        '/',
        '/meals',
        '/plan',
        '/plan/groceries',
        '/settings/profile',
        '/settings/prices',
        '/settings/about-data',
      ]) {
        await page.goto(route);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await seriousViolations(page), `${route} (${scheme})`).toEqual([]);
      }
      await page.goto('/meals');
      await page
        .getByRole('link', { name: /days? this week/ })
        .first()
        .click();
      await expect(page.getByRole('heading', { level: 2, name: 'Ingredients' })).toBeVisible();
      expect(await seriousViolations(page), `recipe (${scheme})`).toEqual([]);
      await page.goto('/');
      await page.getByTestId('meal-dinner').getByRole('button', { name: 'Why this?' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await seriousViolations(page), `why sheet (${scheme})`).toEqual([]);
    });
  }

  test('backup and delete dialogs', async ({ page }) => {
    await completeWelcome(page);
    await openSettings(page);
    await page.getByRole('button', { name: 'Create backup' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await seriousViolations(page), 'export dialog').toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Delete all data' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect(await seriousViolations(page), 'delete dialog').toEqual([]);
  });
});

test.describe('large text on a small screen', () => {
  test('200% text at 320 px: no horizontal scrolling on any screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await completeWelcome(page);
    await setLanguage(page, 'Filipino'); // Filipino strings are the longest.
    for (const route of ['/welcome', ...ROUTES]) {
      await page.goto(route);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${route} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  });
});
