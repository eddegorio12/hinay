import { expect, test, type Page } from '@playwright/test';

/** Clicks "Next section" and samples every animated section's transform and opacity for 700 ms. */
async function sampleSectionChange(page: Page) {
  return page.evaluate(async () => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Next section');
    if (!button) throw new Error('Next section button missing');
    const transforms = new Set<string>();
    const opacities = new Set<string>();
    button.click();
    const start = performance.now();
    while (performance.now() - start < 700) {
      for (const el of document.querySelectorAll('[data-testid="section-host"] [data-section]')) {
        const style = getComputedStyle(el);
        transforms.add(style.transform);
        opacities.add(style.opacity);
      }
      await new Promise(requestAnimationFrame);
    }
    return { transforms: [...transforms], opacities: [...opacities] };
  });
}

const IDENTITY = new Set(['none', 'matrix(1, 0, 0, 1, 0, 0)']);

async function ready(page: Page) {
  await page.goto('/design-system');
  await expect(page.getByRole('heading', { name: 'Today', level: 3 })).toBeVisible();
  // Let the lazily loaded animation features arrive.
  await page.waitForLoadState('networkidle');
}

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('section changes fade without translating or scaling', async ({ page }) => {
    await ready(page);
    const { transforms, opacities } = await sampleSectionChange(page);
    await expect(page.getByRole('heading', { name: 'Plan', level: 3 })).toBeVisible();
    expect(transforms.filter((t) => !IDENTITY.has(t))).toEqual([]);
    // It still fades (an opacity change), it just doesn't move.
    expect(opacities.length).toBeGreaterThan(1);
  });

  test('the sheet appears with a fade, not a slide', async ({ page }) => {
    await ready(page);
    await page.getByRole('button', { name: 'Open sheet' }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    const animation = await sheet.evaluate((el) => {
      const style = getComputedStyle(el);
      return { name: style.animationName, duration: parseFloat(style.animationDuration) };
    });
    expect(animation.name).toBe('fade-in');
    expect(animation.duration).toBeLessThanOrEqual(0.15);
  });
});

test.describe('full motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('section changes move (so the reduced-motion check is meaningful)', async ({ page }) => {
    await ready(page);
    const { transforms } = await sampleSectionChange(page);
    await expect(page.getByRole('heading', { name: 'Plan', level: 3 })).toBeVisible();
    expect(transforms.some((t) => !IDENTITY.has(t))).toBe(true);
  });
});
