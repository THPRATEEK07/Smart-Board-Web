import { expect, test } from '@playwright/test';

test('draws a visible stroke on the board with the Pen tool', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  const stage = page.getByTestId('board-stage-container');
  await expect(stage).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pen', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const before = await stage.screenshot();

  const startX = box.x + box.width * 0.25;
  const startY = box.y + box.height * 0.4;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + box.width * 0.25, startY + box.height * 0.1, {
    steps: 10,
  });
  await page.mouse.move(startX + box.width * 0.45, startY - box.height * 0.05, {
    steps: 10,
  });
  await page.mouse.up();

  const after = await stage.screenshot();
  expect(Buffer.compare(before, after)).not.toBe(0);
  expect(errors).toEqual([]);
});
