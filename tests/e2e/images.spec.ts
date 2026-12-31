import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

// Valid tiny 1x1 blue PNG for upload/backup tests.
const SAMPLE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAP9aA/8p+O4tAAAAAElFTkSuQmCC',
  'base64',
);

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('adds an image, rejects unsupported file, eraser ignores image, and backup preserves image', async ({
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
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const blank = await readCanvasDataUrl(inkCanvas);

  const openImageSource = async () => {
    if (testInfo.project.name === 'phone') {
      await page.getByRole('button', { name: 'More' }).click();
      return page.getByTestId('panel-image-file-input');
    }
    await page.getByRole('button', { name: 'Image', exact: true }).click();
    return page.getByTestId('image-file-input');
  };

  // 1. Unsupported file type shows plain error message
  const input1 = await openImageSource();
  await input1.setInputFiles({
    name: 'bad.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not an image'),
  });
  await expect(page.getByRole('alert')).toContainText('PNG, JPG, WebP, GIF, or SVG');

  // 2. Valid PNG image lands centred and selected
  const input2 = await openImageSource();
  await input2.setInputFiles({
    name: 'diagram.png',
    mimeType: 'image/png',
    buffer: SAMPLE_PNG,
  });
  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);
  const withImage = await readCanvasDataUrl(inkCanvas);

  // 3. Dragging the Eraser across the image MUST NOT delete the image
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.mouse.move(box.x + box.width * 0.48, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.5, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(withImage);

  // 4. Backup file includes embedded image asset and reopens cleanly
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
  } else {
    await page.getByRole('button', { name: 'Options' }).click();
  }
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  if (!path) return;
  const backupText = await readFile(path, 'utf-8');
  const parsed = JSON.parse(backupText) as { assets?: Array<{ dataUrl: string }> };
  expect(parsed.assets?.length).toBeGreaterThanOrEqual(1);
  expect(parsed.assets?.[0]?.dataUrl.startsWith('data:image/')).toBe(true);

  await page.getByRole('button', { name: 'Clear page' }).click();
  await page.keyboard.press('Escape');
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(blank);

  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
  } else {
    await page.getByRole('button', { name: 'Options' }).click();
  }
  await page.getByTestId('backup-file-input').setInputFiles({
    name: download.suggestedFilename(),
    mimeType: 'application/json',
    buffer: Buffer.from(backupText),
  });
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);

  expect(errors).toEqual([]);
});
