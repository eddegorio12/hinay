import { expect, test, type Page } from '@playwright/test';

const MIN = 44;

/** Waits until no CSS or Web Animations are running, so sizes aren't measured mid-animation. */
async function settle(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
}

/** Every visible interactive element on the page with a target smaller than 44 x 44 CSS px. */
async function smallTargets(page: Page) {
  await settle(page);
  return page.evaluate((min) => {
    const selector = [
      'a[href]',
      'button',
      'input:not([type="hidden"])',
      'select',
      'textarea',
      'summary',
      '[role="button"]',
      '[role="switch"]',
      '[role="radio"]',
      '[role="checkbox"]',
      '[role="combobox"]',
      '[role="option"]',
      '[role="tab"]',
      '[role="menuitem"]',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');
    const results: { element: string; width: number; height: number }[] = [];
    let count = 0;
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      if (element.closest('[aria-hidden="true"]')) continue;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (
        rect.width === 0 ||
        rect.height === 0 ||
        style.visibility === 'hidden' ||
        style.display === 'none'
      ) {
        continue;
      }
      // Visually hidden focus helpers (for example Radix Toast's focus proxies) are not pointer targets.
      if (style.clip === 'rect(0px, 0px, 0px, 0px)') continue;
      count++;
      if (rect.width < min - 0.01 || rect.height < min - 0.01) {
        const name = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 40) ?? '';
        results.push({
          element: `${element.tagName.toLowerCase()}[role=${element.getAttribute('role') ?? ''}] "${name}"`,
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
        });
      }
    }
    return { count, results };
  }, MIN);
}

test('every interactive element in the gallery is at least 44 x 44 CSS px', async ({ page }) => {
  await page.goto('/design-system');
  await expect(page.getByRole('heading', { name: 'Hinay', level: 1 })).toBeVisible();

  const main = await smallTargets(page);
  expect(main.count).toBeGreaterThan(15);
  expect(main.results).toEqual([]);

  // Inside each overlay as well.
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await smallTargets(page)).results).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Open sheet' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await smallTargets(page)).results).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  expect((await smallTargets(page)).results).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('combobox', { name: /Units/ }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  expect((await smallTargets(page)).results).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Show toast' }).click();
  await expect(page.getByText('Update available', { exact: true })).toBeVisible();
  expect((await smallTargets(page)).results).toEqual([]);
});

test('keyboard focus shows a visible accent ring', async ({ page }) => {
  await page.goto('/design-system');
  const button = page.getByRole('button', { name: 'Swap workout' });
  await button.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS('outline-style', 'solid');
  await expect(button).toHaveCSS('outline-width', '3px');
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim(),
  );
  expect(accent.length).toBeGreaterThan(0);
});

test.describe('text scaling', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('no horizontal scrolling at 320 px wide with 200% text', async ({ page }) => {
    await page.goto('/design-system');
    await expect(page.getByRole('heading', { name: 'Hinay', level: 1 })).toBeVisible();
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    const overflow = await page.evaluate(() => {
      const root = document.scrollingElement ?? document.documentElement;
      return root.scrollWidth - root.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
