import { expect, test } from '@playwright/test';

test('adds, switches, deletes a page, and restores it via Undo toast', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  const openPagesIfNeeded = async () => {
    if (testInfo.project.name !== 'desktop') {
      await page.getByRole('button', { name: 'Pages' }).click();
    }
  };

  await openPagesIfNeeded();
  await expect(page.getByRole('button', { name: 'Delete page 1' })).toBeDisabled();

  await page.getByRole('button', { name: 'Add page' }).click();
  if (testInfo.project.name !== 'desktop') {
    await openPagesIfNeeded();
  }
  await expect(page.getByRole('button', { name: 'Open page 2' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  // Delete page 2 -> Undo toast appears (sheet closes on tablet/phone so toast is directly clickable)
  await page.getByRole('button', { name: 'Delete page 2' }).click();
  await expect(page.getByRole('status')).toContainText('Page deleted.');
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();

  await openPagesIfNeeded();
  await expect(page.getByRole('button', { name: 'Open page 2' })).toBeVisible();
  expect(errors).toEqual([]);
});
