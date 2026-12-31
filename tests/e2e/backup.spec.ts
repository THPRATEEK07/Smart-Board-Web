import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

async function drawLine(
  page: import('@playwright/test').Page,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 8 });
  await page.mouse.up();
}

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('saves a backup copy, reopens it as a new copy, and rejects damaged files', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  await expect(page.getByTestId('save-status')).toBeVisible();

  if (testInfo.project.name !== 'phone') {
    const title = page.getByLabel('Board name');
    await title.fill('Fractions lesson');
    await title.press('Enter');
  }

  const stage = page.getByTestId('board-stage-container');
  const inkCanvas = stage.locator('canvas').nth(1);
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const blank = await readCanvasDataUrl(inkCanvas);
  await drawLine(
    page,
    box.x + box.width * 0.25,
    box.y + box.height * 0.5,
    box.x + box.width * 0.75,
    box.y + box.height * 0.5,
  );
  const drawn = await readCanvasDataUrl(inkCanvas);
  expect(drawn).not.toBe(blank);

  const openOptions = async () => {
    if (testInfo.project.name === 'phone') {
      await page.getByRole('button', { name: 'More' }).click();
    } else {
      await page.getByRole('button', { name: 'Options' }).click();
    }
  };

  // Save a copy
  await openOptions();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  if (!downloadPath) return;
  const savedJson = await readFile(downloadPath, 'utf-8');

  // Clear current page so we can prove reopening restores the drawing
  await page.getByRole('button', { name: 'Clear page' }).click();
  await page.keyboard.press('Escape');
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(blank);

  // Try a damaged file first -> plain error message, board stays intact
  await openOptions();
  await page.getByTestId('backup-file-input').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{broken json'),
  });
  await expect(page.getByRole('alert')).toContainText('damaged');

  // Reopen the valid saved backup -> opens as a new copy with drawing restored
  await openOptions();
  await page.getByTestId('backup-file-input').setInputFiles({
    name: download.suggestedFilename(),
    mimeType: 'application/json',
    buffer: Buffer.from(savedJson),
  });
  await expect(page.getByRole('status').last()).toContainText(
    'Opened backup as a new copy.',
  );
  if (testInfo.project.name !== 'phone') {
    await expect(page.getByLabel('Board name')).toHaveValue('Fractions lesson (copy)');
  }
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);

  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByTestId('save-status')).toBeVisible();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);
  expect(errors).toEqual([]);
});
