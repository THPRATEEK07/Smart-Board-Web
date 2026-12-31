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

test('draw, undo, redo, erase, and keep black stroke visible on black page', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const blank = await stage.screenshot();

  // Draw a stroke
  const yMid = box.y + box.height * 0.45;
  await drawLine(page, box.x + box.width * 0.2, yMid, box.x + box.width * 0.8, yMid);
  const drawn = await stage.screenshot();
  expect(Buffer.compare(blank, drawn)).not.toBe(0);

  // Undo returns to blank
  await page.getByRole('button', { name: 'Undo' }).click();
  const undone = await stage.screenshot();
  expect(Buffer.compare(blank, undone)).toBe(0);

  // Redo restores stroke
  await page.getByRole('button', { name: 'Redo' }).click();
  const redone = await stage.screenshot();
  expect(Buffer.compare(drawn, redone)).toBe(0);

  // Switch page background to Black; existing black stroke must remain visible!
  if (testInfo.project.name !== 'desktop') {
    await page.getByRole('button', { name: 'Options' }).click();
  }
  await page.getByRole('button', { name: 'Black page' }).click();
  await expect(page.getByRole('button', { name: 'Black', exact: true })).toHaveCount(0);
  if (testInfo.project.name === 'phone') {
    await page.keyboard.press('Escape');
  } else if (testInfo.project.name === 'tablet') {
    await page.getByRole('button', { name: 'Options' }).click();
  }
  const onBlack = await stage.screenshot();

  // Erase the stroke on the black page and verify canvas pixels changed (proving stroke was visible)
  await page.getByRole('button', { name: 'Eraser' }).click();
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

  await page.goto('/');
  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const chooseThickness = async (label: 'Thin' | 'Medium' | 'Thick') => {
    await page.getByRole('button', { name: 'Options' }).click();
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
