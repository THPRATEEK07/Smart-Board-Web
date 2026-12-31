import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const QUADRANT_SVG = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
    <rect x="0" y="0" width="120" height="80" fill="#DC2626"/>
    <rect x="120" y="0" width="120" height="80" fill="#2563EB"/>
    <rect x="0" y="80" width="120" height="80" fill="#16A34A"/>
    <rect x="120" y="80" width="120" height="80" fill="#CA8A04"/>
  </svg>`,
  'utf-8',
);

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('crops an image non-destructively with Undo, Reset crop, thumbnails, and backup', async ({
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

  // Upload four-colour quadrant image (converted to bitmap by imageProcessor)
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByTestId('panel-image-file-input').setInputFiles({
      name: 'quadrants.svg',
      mimeType: 'image/svg+xml',
      buffer: QUADRANT_SVG,
    });
  } else {
    await page.getByRole('button', { name: 'Image', exact: true }).click();
    await page.getByTestId('image-file-input').setInputFiles({
      name: 'quadrants.svg',
      mimeType: 'image/svg+xml',
      buffer: QUADRANT_SVG,
    });
  }

  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);
  const uncropped = await readCanvasDataUrl(inkCanvas);

  // Open Crop dialog
  await page.getByRole('button', { name: 'Crop', exact: true }).click();
  await expect(page.getByTestId('image-crop-box')).toBeVisible();
  const frameBox = await page.getByTestId('image-crop-frame').boundingBox();
  expect(frameBox).not.toBeNull();
  if (!frameBox) return;

  // Drag right edge inward by 40% and bottom edge inward by 35%
  const east = await page.getByTestId('crop-handle-e').boundingBox();
  expect(east).not.toBeNull();
  if (!east) return;
  await page.mouse.move(east.x + east.width / 2, east.y + east.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    east.x + east.width / 2 - frameBox.width * 0.4,
    east.y + east.height / 2,
    { steps: 6 },
  );
  await page.mouse.up();

  const south = await page.getByTestId('crop-handle-s').boundingBox();
  expect(south).not.toBeNull();
  if (!south) return;
  await page.mouse.move(south.x + south.width / 2, south.y + south.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    south.x + south.width / 2,
    south.y + south.height / 2 - frameBox.height * 0.35,
    { steps: 6 },
  );
  await page.mouse.up();

  await expect(page.getByRole('button', { name: 'Reset crop' })).toBeEnabled();
  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/p5-crop-modal.png' });
  }

  // Cancel must discard the drag
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('image-crop-box')).toHaveCount(0);
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(uncropped);

  // Re-open, drag top-left corner, and click Done
  await page.getByRole('button', { name: 'Crop', exact: true }).click();
  await expect(page.getByTestId('image-crop-box')).toBeVisible();
  const nw = await page.getByTestId('crop-handle-nw').boundingBox();
  expect(nw).not.toBeNull();
  if (!nw) return;
  await page.mouse.move(nw.x + nw.width / 2, nw.y + nw.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    nw.x + nw.width / 2 + frameBox.width * 0.35,
    nw.y + nw.height / 2 + frameBox.height * 0.3,
    { steps: 6 },
  );
  await page.mouse.up();
  await page.getByRole('button', { name: 'Done' }).click();

  await expect(page.getByTestId('image-crop-box')).toHaveCount(0);
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(uncropped);
  const cropped = await readCanvasDataUrl(inkCanvas);

  if (testInfo.project.name === 'desktop') {
    // Check thumbnail uses cropped nested <svg overflow="hidden">
    await page.getByRole('button', { name: 'Pages' }).click();
    await expect(page.locator('[role="dialog"] svg svg[overflow="hidden"]').first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Undo restores uncropped image; Redo re-applies crop
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(uncropped);
    await page.getByRole('button', { name: 'Redo' }).click();
    await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(cropped);

    // Backup preserves crop metadata
    await page.getByRole('button', { name: 'Options' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save a copy' }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).not.toBeNull();
    if (!path) return;
    const raw = await readFile(path, 'utf-8');
    const parsed = JSON.parse(raw) as {
      slides: Array<{ elements: Array<{ type: string; crop?: { x: number; y: number } }> }>;
    };
    const imgEl = parsed.slides[0]?.elements.find((e) => e.type === 'image');
    expect(imgEl?.crop).toBeDefined();
    expect(imgEl?.crop?.x).toBeGreaterThan(0.2);
    expect(imgEl?.crop?.y).toBeGreaterThan(0.2);
    await page.keyboard.press('Escape');
  }

  // Re-open Crop and Reset crop restores original uncropped image
  await page.getByRole('button', { name: 'Crop', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reset crop' })).toBeEnabled();
  await page.getByRole('button', { name: 'Reset crop' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(uncropped);

  expect(errors).toEqual([]);
});
