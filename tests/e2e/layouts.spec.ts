import { expect, test } from '@playwright/test';

test('renders the right layout mode with no console errors', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');

  if (testInfo.project.name === 'phone') {
    await expect(page.getByRole('button', { name: 'Pages' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Redo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'More' })).toBeVisible();
  } else {
    await expect(page.getByLabel('Board name')).toHaveValue('Untitled lesson');
    await expect(page.getByTestId('pager-capsule')).toBeVisible();
    await expect(page.getByTestId('floating-control-bar')).toBeVisible();
  }

  const root = page.locator('[data-layout]');
  await expect(root).toHaveAttribute('data-layout', testInfo.project.name);
  if (testInfo.project.name === 'phone') {
    await page.screenshot({ path: 'test-results/phone-layout.png' });
  }
  expect(errors).toEqual([]);
});
