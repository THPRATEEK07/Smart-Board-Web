import { expect, test } from '@playwright/test';

test('Wireframe Stage 2: starter screens, Repeat grid, Find & replace, Command search, Auto layout, Adapt & reload', async ({
  page,
}, testInfo) => {
  if (testInfo.project.name !== 'desktop') {
    test.skip();
    return;
  }

  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Create new board' }).click();
  await page.getByTestId('pick-board-wireframe').click();
  await expect(page.getByTestId('wf-canvas')).toBeVisible();

  // 1. Add a Login starter screen from Screens tab
  await page.getByTestId('wf-tab-screens').click();
  await page.getByTestId('wf-starter-login').click();
  await expect(page.locator('[data-node-kind="frame"]')).toHaveCount(1);
  await expect(page.getByText('Welcome back')).toBeVisible();

  // 2. Open Quick Command Search (Ctrl+K) and add Dashboard starter screen
  await page.keyboard.press('Control+k');
  await expect(page.getByTestId('wf-cmd-input')).toBeVisible();
  await page.getByTestId('wf-cmd-input').fill('dashboard');
  await page.getByTestId('wf-cmd-screen-dashboard').click();
  await expect(page.locator('[data-node-kind="frame"]')).toHaveCount(2);

  // 3. Find and replace text across screens
  await page.getByTestId('wf-open-find-replace').click();
  await page.getByTestId('wf-find-input').fill('Welcome back');
  await page.getByTestId('wf-replace-input').fill('Hello developer');
  await page.getByTestId('wf-replace-apply').click();
  await expect(page.getByText('Hello developer')).toBeVisible();

  // 4. Adapt the Login phone frame to Tablet size + enable Auto layout
  await page.getByTestId('wf-tab-layers').click();
  await page.getByRole('button', { name: 'Login screen' }).click();
  await page.getByTestId('wf-adapt-tablet').click();
  await page.getByTestId('wf-autolayout-toggle').click();

  // 5. Repeat a primary button into a 3x1 row with custom sample data
  await page.getByTestId('wf-tab-library').click();
  await page.getByTestId('wf-add-button-primary').click();
  await page.getByTestId('wf-open-repeat').click();
  await page.getByTestId('wf-repeat-cols').fill('3');
  await page.getByTestId('wf-repeat-data').fill('One\nTwo\nThree');
  await page.getByTestId('wf-repeat-apply').click();
  await expect(page.getByText('Two')).toBeVisible();
  await expect(page.getByText('Three')).toBeVisible();

  // 6. Save one copy as reusable component
  await page.getByTestId('wf-tab-layers').click();
  await page.getByRole('button', { name: 'Two' }).click();
  await page.getByTestId('wf-save-component').click();
  await expect(page.getByTestId('wf-sync-component')).toBeVisible();

  await page.screenshot({ path: 'test-results/wireframe-stage2-desktop.png' });

  // 7. Autosave + reload preserves starter screens, edits, and reusable components
  await page.waitForTimeout(1300);
  await page.reload();
  await expect(page.getByTestId('wf-canvas')).toBeVisible();
  await expect(page.getByText('Hello developer')).toBeVisible();
  await expect(page.locator('[data-node-kind="frame"]')).toHaveCount(2);

  expect(errors).toEqual([]);
});
