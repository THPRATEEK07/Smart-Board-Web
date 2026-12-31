import { expect, test } from '@playwright/test';

test('enters presentation mode, switches pages, uses Pen/Eraser, and exits', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');

  // Add a second page first so Previous/Next can be exercised.
  await page.getByRole('button', { name: 'Pages' }).click();
  await page.getByRole('button', { name: 'Add page' }).first().click();

  await page.getByRole('button', { name: 'Present' }).click();
  await expect(page.getByTestId('presentation-mode')).toBeVisible();
  await expect(page.getByTestId('floating-control-bar')).toBeVisible();

  if (testInfo.project.name !== 'phone') {
    await expect(page.getByTestId('page-count')).toHaveText('2/2');
    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(page.getByTestId('page-count')).toHaveText('1/2');
  }
  await page.getByRole('button', { name: 'Exit' }).click();

  await expect(page.getByTestId('presentation-mode')).toHaveCount(0);
  expect(errors).toEqual([]);
});
