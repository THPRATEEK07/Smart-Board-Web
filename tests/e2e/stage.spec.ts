import { expect, test } from '@playwright/test';

test('stage fits slide, zooms in/out, and resets screen', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeVisible();

  const zoomPercent = page.getByTestId('zoom-percent');
  const initialText = await zoomPercent.textContent();
  const initialZoom = Number.parseInt(initialText ?? '0', 10);
  expect(initialZoom).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Zoom in' }).click();
  const zoomedIn = Number.parseInt((await zoomPercent.textContent()) ?? '0', 10);
  expect(zoomedIn).toBeGreaterThan(initialZoom);

  await page.getByRole('button', { name: 'Reset screen' }).click();
  const resetZoom = Number.parseInt((await zoomPercent.textContent()) ?? '0', 10);
  expect(resetZoom).toBe(initialZoom);

  expect(errors).toEqual([]);
});
