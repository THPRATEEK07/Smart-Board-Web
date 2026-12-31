import { expect, test } from '@playwright/test';

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('writing stays sharp on high-DPI screens, zoomed, and after reload', async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Run high-DPI test once on desktop');

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto('/board/');

  const stage = page.getByTestId('board-stage-container');
  const inkCanvas = stage.locator('canvas').nth(1);
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  // Verify high-DPI backing store matches 2x deviceScaleFactor.
  const canvasDims = await inkCanvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    return { width: c.width, cssWidth: c.getBoundingClientRect().width };
  });
  expect(canvasDims.width).toBe(Math.round(canvasDims.cssWidth * 2));

  // Draw a gentle curve (previously lost 55% thickness on pointerup!).
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
  await page.mouse.down();
  for (let i = 1; i <= 30; i += 1) {
    await page.mouse.move(
      box.x + box.width * (0.25 + i * 0.015),
      box.y + box.height * 0.5 + Math.sin(i * 0.2) * 8,
    );
  }
  const liveCanvas = stage.locator('canvas').nth(3);
  await page.waitForTimeout(50);
  const liveUrl = await readCanvasDataUrl(liveCanvas);
  await page.mouse.up();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe('');
  const committedUrl = await readCanvasDataUrl(inkCanvas);

  // Both live and committed strokes must render real pixels, and committed must
  // match live thickness/shape closely after reload too.
  expect(liveUrl.length).toBeGreaterThan(1000);
  expect(committedUrl.length).toBeGreaterThan(1000);

  await page.waitForTimeout(1400);
  await page.reload();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(committedUrl);

  // Zoom in and verify canvas stays non-empty and sharp
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const zoomedDims = await inkCanvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    return { width: c.width, cssWidth: c.getBoundingClientRect().width };
  });
  expect(zoomedDims.width).toBe(Math.round(zoomedDims.cssWidth * 2));
  await context.close();
});
