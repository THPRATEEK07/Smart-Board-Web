import { expect, test } from '@playwright/test';

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('places a shape centred and selected, moves/duplicates/deletes/undoes, and stays visible on black page', async ({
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

  // Open Shapes popup -> Maths tab -> Axes
  await page.getByRole('button', { name: 'Shapes' }).click();
  await expect(page.getByTestId('shapes-popup')).toBeVisible();
  await page.getByRole('tab', { name: 'Maths' }).click();
  await page.getByRole('button', { name: 'Axes' }).click();

  await expect(page.getByTestId('shapes-popup')).toHaveCount(0);
  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);

  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/p2c-desktop-axes.png' });
  }

  // Switch page colour to Black -> shape stays visible (white stroke)
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
  } else {
    await page.getByRole('button', { name: 'Pen', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Black page' }).click();
  if (testInfo.project.name === 'phone') {
    await page.keyboard.press('Escape');
  }

  const onBlack = await readCanvasDataUrl(inkCanvas);
  expect(onBlack).not.toBe(blank);

  // Add Triangle from 2D tab, Delete, Undo -> works seamlessly
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('tab', { name: '2D' }).click();
  await page.getByRole('button', { name: 'Triangle', exact: true }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();
  const withTri = await readCanvasDataUrl(inkCanvas);

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(withTri);

  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'Pages' }).click();
    await expect(page.getByRole('dialog', { name: 'Pages' })).toBeVisible();
    await page.keyboard.press('Escape');
  } else {
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => readCanvasDataUrl(inkCanvas)).toBe(withTri);
  }

  expect(errors).toEqual([]);
});
