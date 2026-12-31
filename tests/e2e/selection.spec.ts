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

test('selects, moves, copies to another page, duplicates, deletes, and undoes', async ({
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

  // 1. Draw a horizontal stroke in the centre
  const yMid = box.y + box.height * 0.45;
  await drawLine(page, box.x + box.width * 0.3, yMid, box.x + box.width * 0.65, yMid);
  const afterDraw = await readCanvasDataUrl(inkCanvas);
  expect(afterDraw).not.toBe(blank);

  // 2. Switch to Select, close popup, and drag a box around the stroke
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.keyboard.press('Escape');
  await drawLine(
    page,
    box.x + box.width * 0.2,
    yMid - 40,
    box.x + box.width * 0.75,
    yMid + 40,
  );
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/p2b-desktop-selection.png' });
  }

  // 3. Copy the stroke
  await page.getByRole('button', { name: 'Copy', exact: true }).click();

  // 4. Move the selected stroke downward and verify pixels changed + Undo restores
  await drawLine(page, box.x + box.width * 0.45, yMid, box.x + box.width * 0.45, yMid + 50);
  const afterMove = await readCanvasDataUrl(inkCanvas);
  expect(afterMove).not.toBe(afterDraw);

  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'Undo' }).click();
  } else {
    await page.getByRole('button', { name: 'Undo' }).click();
  }
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(afterDraw);

  // 5. Add page 2, verify blank, then Paste copied stroke on page 2
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'Pages' }).click();
    await page.getByRole('button', { name: 'Add page' }).first().click();
  } else {
    await page.getByRole('button', { name: 'Add page' }).click();
  }
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(blank);

  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('button', { name: 'Paste here' }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // 6. Duplicate then Delete then Undo restores
  const afterPaste = await readCanvasDataUrl(inkCanvas);
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(afterPaste);
  const afterDup = await readCanvasDataUrl(inkCanvas);

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(afterDup);

  expect(errors).toEqual([]);
});
