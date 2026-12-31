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
  await page.mouse.move(x2, y2, { steps: 10 });
  await page.mouse.up();
}

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('draw, undo, redo, erase, and keep black stroke visible on black page', async ({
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

  // Draw a stroke
  const yMid = box.y + box.height * 0.45;
  await drawLine(page, box.x + box.width * 0.2, yMid, box.x + box.width * 0.8, yMid);
  const drawn = await readCanvasDataUrl(inkCanvas);
  expect(drawn).not.toBe(blank);

  // Undo returns to blank
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(blank);

  // Redo restores stroke
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(drawn);

  // Open Pen options popup / More sheet -> switch page background to Black
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
  } else {
    await page.getByRole('button', { name: 'Pen', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Black page' }).click();
  if (testInfo.project.name === 'phone') {
    await expect(page.getByRole('button', { name: 'Black', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
  } else {
    // Popup auto-closes on pick; reopen to verify matching swatch is hidden.
    await page.getByRole('button', { name: 'Pen', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Black', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
  }
  const onBlack = await stage.screenshot();

  // Erase the stroke on the black page (tapping Eraser opens its popup; pick board to close & erase)
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await page.keyboard.press('Escape');
  await drawLine(
    page,
    box.x + box.width * 0.5,
    yMid - 15,
    box.x + box.width * 0.5,
    yMid + 15,
  );
  const afterErase = await stage.screenshot();
  expect(Buffer.compare(onBlack, afterErase)).not.toBe(0);

  expect(errors).toEqual([]);
});

test('phone thickness check: Thin, Medium, and Thick strokes visible at fit and zoomed', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'Phone-specific visual check');

  await page.goto('/board/');
  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const chooseThickness = async (label: 'Thin' | 'Medium' | 'Thick') => {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: label }).click();
    await page.keyboard.press('Escape');
  };

  await chooseThickness('Thin');
  const beforeThin = await stage.screenshot();
  await drawLine(
    page,
    box.x + box.width * 0.15,
    box.y + box.height * 0.42,
    box.x + box.width * 0.85,
    box.y + box.height * 0.42,
  );
  const afterThin = await stage.screenshot();
  expect(Buffer.compare(beforeThin, afterThin)).not.toBe(0);

  await chooseThickness('Medium');
  await drawLine(
    page,
    box.x + box.width * 0.15,
    box.y + box.height * 0.5,
    box.x + box.width * 0.85,
    box.y + box.height * 0.5,
  );

  await chooseThickness('Thick');
  await drawLine(
    page,
    box.x + box.width * 0.15,
    box.y + box.height * 0.58,
    box.x + box.width * 0.85,
    box.y + box.height * 0.58,
  );

  await stage.screenshot({ path: 'test-results/phone-thickness-fit.png' });

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await stage.screenshot({ path: 'test-results/phone-thickness-zoomed.png' });
});
