import { expect, test } from '@playwright/test';

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('Phase 4: insert/duplicate/reorder pages, grid backgrounds, and project list', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Phase 4 full flow checked on desktop');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  const stage = page.getByTestId('board-stage-container');
  const bgCanvas = stage.locator('canvas').nth(0);
  const plainBg = await readCanvasDataUrl(bgCanvas);

  // 1. Switch page grid to Graph paper -> background canvas updates visibly
  await page.getByRole('button', { name: 'Pen', exact: true }).click();
  await page.getByRole('button', { name: 'Graph grid' }).click();
  await expect.poll(() => readCanvasDataUrl(bgCanvas)).not.toBe(plainBg);
  await page.keyboard.press('Escape');

  // 2. Insert page after, Duplicate, and Reorder in Pages sidebar
  await page.getByRole('button', { name: 'Pages' }).click();
  await page.getByRole('button', { name: 'Insert page after page 1' }).click();
  await expect(page.getByText('Page 2')).toBeVisible();
  await page.getByRole('button', { name: 'Duplicate page 1' }).click();
  await expect(page.getByText('Page 3')).toBeVisible();
  await page.getByRole('button', { name: 'Move page 2 up' }).click();
  await page.screenshot({ path: 'test-results/p4-pages-and-grid.png' });
  await page.keyboard.press('Escape');

  // 3. Project list: create a new board, verify switch, reopen original
  await page.getByRole('button', { name: 'Boards' }).click();
  await expect(page.getByRole('dialog', { name: 'Your boards' })).toBeVisible();
  await page.getByRole('button', { name: 'Duplicate current' }).click();
  await expect(page.getByText('(copy)')).toBeVisible();
  await page.getByRole('button', { name: 'New board' }).click();
  await page.getByTestId('pick-board-pages').click();
  await expect(page.getByText('1/1')).toBeVisible();

  await page.getByRole('button', { name: 'Boards' }).click();
  await expect(page.getByRole('dialog', { name: 'Your boards' })).toBeVisible();
  await page.screenshot({ path: 'test-results/p4-boards-dialog.png' });
  await page.keyboard.press('Escape');

  expect(errors).toEqual([]);
});
