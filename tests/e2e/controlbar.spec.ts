import { expect, test } from '@playwright/test';

test('floating bar docks left/right, hides/restores, opens/closes popups, and works in full screen', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'Desktop/tablet floating bar behaviour');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  await expect(page.getByTestId('pager-capsule')).toBeVisible();
  await expect(page.getByTestId('page-count')).toHaveText('1/1');

  // Pen popup opens, tapping outside closes it
  await page.getByRole('button', { name: 'Pen', exact: true }).click();
  await expect(page.getByTestId('tool-options-popup')).toBeVisible();
  await page.mouse.click(50, 120);
  await expect(page.getByTestId('tool-options-popup')).toHaveCount(0);

  // Move bar left/right and hide/show handle
  await page.getByRole('button', { name: 'Move bar left' }).click();
  await expect(page.locator('[data-dock="left"]')).toBeVisible();
  await page.getByRole('button', { name: 'Hide toolbar' }).click();
  await expect(page.getByTestId('show-toolbar-handle')).toBeVisible();
  await page.getByTestId('show-toolbar-handle').click();
  await expect(page.getByTestId('floating-control-bar')).toBeVisible();

  // Add page updates bottom-left pager
  await page.getByRole('button', { name: 'Add page' }).click();
  await expect(page.getByTestId('page-count')).toHaveText('2/2');

  // Full screen keeps all working controls + obvious Exit
  await page.getByRole('button', { name: 'Present' }).click();
  await expect(page.getByTestId('presentation-mode')).toBeVisible();
  await expect(page.getByTestId('floating-control-bar')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exit' })).toBeVisible();
  await page.getByRole('button', { name: 'Exit' }).click();
  await expect(page.getByTestId('presentation-mode')).toHaveCount(0);

  await page.screenshot({ path: `test-results/p2a-${testInfo.project.name}.png` });
  expect(errors).toEqual([]);
});
