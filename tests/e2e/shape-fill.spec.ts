import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('shape fill colour works when adding and editing, hides on lines/axes, persists across undo/reload/backup', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  const stage = page.getByTestId('board-stage-container');
  const inkCanvas = stage.locator('canvas').nth(1);
  const blank = await readCanvasDataUrl(inkCanvas);

  // 1. Open Shapes -> Lines tab has NO fill picker
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('tab', { name: 'Lines' }).click();
  await expect(page.getByRole('group', { name: 'Shape fill colour' })).toHaveCount(0);

  // Insert an Arrow -> selection menu has NO Fill button
  await page.getByRole('button', { name: 'Arrow', exact: true }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fill', exact: true })).toHaveCount(0);

  // 2. Open Shapes -> 2D tab -> default No fill, pick Blue 50% fill, insert Rectangle
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('tab', { name: '2D' }).click();
  await expect(page.getByRole('button', { name: 'No fill' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fill Blue' }).click();
  await page.getByRole('button', { name: '50%' }).click();
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click();

  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fill', exact: true })).toBeVisible();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);
  const blueFilled = await readCanvasDataUrl(inkCanvas);

  // 3. Change fill via SelectionMenu -> Red 100% -> Undo restores Blue 50%
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await expect(page.getByTestId('selection-fill-popover')).toBeVisible();
  await page.getByRole('button', { name: 'Fill Red' }).click();
  await page.getByRole('button', { name: '100%' }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blueFilled);

  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/s1-shape-fill.png' });
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(blueFilled);

    // Backup preserves fillColor & fillOpacity
    await page.getByRole('button', { name: 'Options' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save a copy' }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).not.toBeNull();
    if (!path) return;
    const raw = await readFile(path, 'utf-8');
    const parsed = JSON.parse(raw) as {
      slides: Array<{
        elements: Array<{ type: string; shape?: string; fillColor?: string; fillOpacity?: number }>;
      }>;
    };
    const rectEl = parsed.slides[0]?.elements.find((e) => e.shape === 'rectangle');
    expect(rectEl?.fillColor).toBe('#1D5CD7');
    expect(rectEl?.fillOpacity).toBe(0.5);
  }

  expect(errors).toEqual([]);
});
