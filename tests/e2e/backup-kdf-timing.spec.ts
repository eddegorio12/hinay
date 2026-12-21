import { expect, test } from '@playwright/test';

/**
 * Measures backup key derivation (PBKDF2-SHA-256, 600,000 iterations) on a
 * slowed-down CPU, approximating a budget phone (design.md, Risks). The result is
 * printed and attached to the report; record notable changes in docs/backup-format.md.
 */
test('PBKDF2 key derivation stays usable under 4x CPU slowdown', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'CPU throttling needs the Chrome DevTools Protocol');
  test.skip(testInfo.project.name !== 'chromium', 'Measured once, on the desktop Chromium project');

  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  const ms = await page.evaluate(async () => {
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode('correct horse battery'),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const start = performance.now();
    await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: crypto.getRandomValues(new Uint8Array(16)),
        iterations: 600_000,
      },
      material,
      256,
    );
    return performance.now() - start;
  });

  console.log(`PBKDF2-SHA-256 x600,000 with 4x CPU slowdown: ${Math.round(ms)} ms`);
  testInfo.annotations.push({ type: 'pbkdf2-ms-4x', description: String(Math.round(ms)) });
  // Generous ceiling: a regression to an unusable delay should fail loudly.
  expect(ms).toBeLessThan(10_000);
});
