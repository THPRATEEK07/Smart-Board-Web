import { expect, test } from '@playwright/test';

test('Phase 7: welcome tip dismisses, Help dialog opens, and button size option toggles', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');

  // Dismissible welcome tip never blocks writing
  const tip = page.getByTestId('welcome-tip');
  await expect(tip).toBeVisible();
  await tip.getByRole('button', { name: 'Dismiss tip' }).click();
  await expect(tip).toHaveCount(0);

  // Help dialog opens cleanly
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Help & shortcuts' }).click();
  } else {
    await page.getByRole('button', { name: 'Help', exact: true }).click();
  }
  await expect(page.getByRole('dialog', { name: 'SKETORA help & quick guide' })).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/p7-help-dialog.png' });
  }
  await page.keyboard.press('Escape');

  // Toggle Large button size and confirm attribute applies
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
  } else {
    await page.getByRole('button', { name: 'Options' }).click();
  }
  await page.getByRole('button', { name: 'large', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-button-size', 'large');
  await page.getByRole('button', { name: 'normal', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-button-size', 'normal');

  expect(errors).toEqual([]);
});
