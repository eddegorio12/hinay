import { expect, test } from '@playwright/test';
import { startStaticServer } from './static-server';

/**
 * Lighthouse 12 no longer audits installability or Time to Interactive, so these
 * checks use Chromium's DevTools protocol directly (design.md, decision 11).
 */
test.skip(() => test.info().project.name !== 'chromium', 'Uses the Chrome DevTools Protocol; measured once');

test('the app meets Chromium installability criteria', async ({ page }) => {
  const server = await startStaticServer(4181);
  try {
    await page.goto(`${server.url}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const cdp = await page.context().newCDPSession(page);
    const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as {
      installabilityErrors: { errorId: string }[];
    };
    expect(installabilityErrors.map((e) => e.errorId)).toEqual([]);

    const manifest = await (await page.request.get(`${server.url}/manifest.webmanifest`)).json();
    expect(manifest).toMatchObject({ name: 'Hinay', display: 'standalone', start_url: '/', scope: '/' });
    expect(manifest.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);
  } finally {
    await server.close();
  }
});

test('first visit is usable within 4 seconds on slow 4G with a 4x slower CPU', async ({ page }) => {
  const server = await startStaticServer(4182);
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    // Lighthouse's "slow 4G" profile: 150 ms round trip, 1.6 Mbps down, 750 kbps up.
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    const start = Date.now();
    await page.goto(`${server.url}/`, { waitUntil: 'commit' });
    const continueButton = page.getByRole('button', { name: 'Continue' });
    await expect(continueButton).toBeEnabled({ timeout: 10_000 });
    // Usable means it responds: the click must work, not just render.
    await continueButton.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    const usableMs = Date.now() - start;

    console.log(`First visit usable after ${usableMs} ms (slow 4G, 4x CPU)`);
    test.info().annotations.push({ type: 'first-visit-usable-ms', description: String(usableMs) });
    expect(usableMs).toBeLessThanOrEqual(4_000);
  } finally {
    await server.close();
  }
});
