import { expect, test } from '@playwright/test';

test('enters presentation mode, switches pages, uses Pen/Eraser, and exits', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  // Add a second page first so Previous/Next can be exercised.
  if (testInfo.project.name !== 'desktop') {
    await page.getByRole('button', { name: 'Pages' }).click();
  }
  await page.getByRole('button', { name: 'Add page' }).click();

  await page.getByRole('button', { name: 'Present' }).click();
  await expect(page.getByTestId('presentation-mode')).toBeVisible();
  await expect(page.getByTestId('present-page-count')).toHaveText('2 / 2');

  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(page.getByTestId('present-page-count')).toHaveText('1 / 2');

  await page.getByRole('button', { name: 'Eraser' }).click();
  await expect(page.getByRole('button', { name: 'Eraser' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByRole('button', { name: 'Exit presentation' }).click();
  await expect(page.getByTestId('presentation-mode')).toHaveCount(0);
  expect(errors).toEqual([]);
});
