import { expect, test } from '@playwright/test';

test('fonts are self-hosted and the face covering ñ loads', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? 'http://localhost:4173').origin;
  const foreign: string[] = [];
  const fontResponses: { url: string; status: number; type: string }[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol !== 'data:' && url.protocol !== 'blob:' && url.origin !== origin) foreign.push(url.href);
  });
  page.on('response', (response) => {
    if (response.request().resourceType() === 'font') {
      fontResponses.push({
        url: response.url(),
        status: response.status(),
        type: response.headers()['content-type'] ?? '',
      });
    }
  });

  await page.goto('/design-system');
  await expect(page.getByText(/Señor Niño/)).toBeVisible();

  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const loaded = await document.fonts.load('600 16px "Plus Jakarta Sans Variable"', 'ñ');
    const faces = [...document.fonts].filter((face) => face.family.includes('Plus Jakarta Sans Variable'));
    const coversN = (range: string) =>
      range.split(',').some((part) => {
        const [start, end] = part
          .trim()
          .replace(/^U\+/i, '')
          .split('-')
          .map((hex) => parseInt(hex, 16));
        return start !== undefined && 0xf1 >= start && 0xf1 <= (end ?? start);
      });
    return {
      loadedForN: loaded.length,
      faceForN: faces.filter((face) => coversN(face.unicodeRange)).map((face) => face.status),
      display: faces.map((face) => face.display),
      bodyFont: getComputedStyle(document.body).fontFamily,
    };
  });

  expect(result.bodyFont).toMatch(/^"?Plus Jakarta Sans Variable/);
  expect(result.loadedForN).toBeGreaterThan(0);
  expect(result.faceForN).toEqual(['loaded']);
  expect(new Set(result.display)).toEqual(new Set(['swap']));

  expect(fontResponses.length).toBeGreaterThan(0);
  for (const font of fontResponses) {
    expect(new URL(font.url).origin).toBe(origin);
    expect(font.url).toMatch(/\.woff2$/);
    expect(font.status).toBe(200);
  }
  expect(foreign).toEqual([]);
});
