import { expect, test } from '@playwright/test';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAP9aA/8p+O4tAAAAAElFTkSuQmCC';

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('Ctrl+V pastes whichever was copied most recently: board item or external image', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Keyboard paste test on desktop');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  const stage = page.getByTestId('board-stage-container');
  const inkCanvas = stage.locator('canvas').nth(1);
  const blank = await readCanvasDataUrl(inkCanvas);

  // 1. Dispatch a native paste event carrying an external PNG image -> pastes image!
  await page.evaluate((b64) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const file = new File([bytes], 'external.png', { type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(file);
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, SAMPLE_PNG_BASE64);

  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);
  const withOneImage = await readCanvasDataUrl(inkCanvas);

  // 2. Place a shape (auto-selected), trigger native copy, then paste -> pastes the SHAPE!
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('tab', { name: '2D' }).click();
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click();
  const withRect = await readCanvasDataUrl(inkCanvas);
  expect(withRect).not.toBe(withOneImage);

  // Copy via native copy event (Ctrl+C no longer prevented!)
  const copiedText = await page.evaluate(() => {
    const dt = new DataTransfer();
    window.dispatchEvent(new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true }));
    return dt.getData('text/plain');
  });
  expect(copiedText.startsWith('smartboard-copy:')).toBe(true);

  await page.evaluate((marker) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', marker);
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, copiedText);
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(withRect);

  // 3. Copy an external image AGAIN -> paste inserts image instead of old shape!
  await page.evaluate((b64) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const file = new File([bytes], 'external2.png', { type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(file);
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, SAMPLE_PNG_BASE64);
  await page.waitForTimeout(200);
  // Check two pages or image count via backup JSON
  await page.getByRole('button', { name: 'Options' }).click();
  const dlPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const dl = await dlPromise;
  const { readFile } = await import('node:fs/promises');
  const json = JSON.parse(await readFile((await dl.path()) ?? '', 'utf-8')) as {
    slides: Array<{ elements: Array<{ type: string }> }>;
  };
  const types = json.slides[0]?.elements.map((e) => e.type) ?? [];
  expect(types.filter((t) => t === 'image')).toHaveLength(2);
  expect(types.filter((t) => t === 'shape')).toHaveLength(2);

  expect(errors).toEqual([]);
});
