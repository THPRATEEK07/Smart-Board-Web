import { expect, test } from '@playwright/test';

test('Wireframe Stage 3: link button to screen, clickable prototype preview with Back, Export dialog & React+Tailwind starting point code', async ({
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

  // 1. Add Login & Dashboard starter screens
  await page.getByTestId('wf-tab-screens').click();
  await page.getByTestId('wf-starter-login').click();
  await page.getByTestId('wf-starter-dashboard').click();

  // 2. Link Login "Sign in" button -> Dashboard screen
  await page.getByTestId('wf-tab-layers').click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const linkSelect = page.getByTestId('wf-link-target');
  await expect(linkSelect).toBeVisible();
  await linkSelect.selectOption({ label: 'Dashboard' });

  // 3. Open clickable Prototype Preview, verify start screen is Login, click Sign in -> Dashboard, click Back
  await page.getByTestId('wf-open-preview').click();
  const previewScreen = page.getByTestId('wf-preview-screen');
  await expect(previewScreen).toBeVisible();
  await expect(previewScreen).toHaveAttribute('data-screen-name', 'Login screen');

  await page.screenshot({ path: 'test-results/wireframe-stage3-preview.png' });

  await page.getByTestId('wf-preview-modal').getByRole('button', { name: 'Sign in' }).click();
  await expect(previewScreen).toHaveAttribute('data-screen-name', 'Dashboard');

  await page.getByTestId('wf-preview-back').click();
  await expect(previewScreen).toHaveAttribute('data-screen-name', 'Login screen');
  await page.getByTestId('wf-preview-close').click();

  // 4. Open Export & handoff dialog, verify React + Tailwind code labelled as starting point
  await page.getByTestId('wf-open-export').click();
  await expect(page.getByTestId('wf-export-png')).toBeVisible();
  await expect(page.getByTestId('wf-export-svg')).toBeVisible();
  await expect(page.getByTestId('wf-export-pdf')).toBeVisible();
  await expect(page.getByTestId('wf-export-json')).toBeVisible();

  await page.getByTestId('wf-export-tab-code').click();
  await expect(page.getByTestId('wf-code-disclaimer')).toContainText('Starting point only');
  await expect(page.getByTestId('wf-code-preview')).toContainText('STARTING POINT ONLY');
  await expect(page.getByTestId('wf-code-preview')).toContainText('export function');
  await page.screenshot({ path: 'test-results/wireframe-stage3-export-code.png' });

  await page.keyboard.press('Escape');

  // 5. Verify link survives autosave + reload
  await page.waitForTimeout(1300);
  await page.reload();
  await expect(page.getByTestId('wf-canvas')).toBeVisible();
  await page.getByTestId('wf-open-preview').click();
  await page.getByTestId('wf-preview-modal').getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('wf-preview-screen')).toHaveAttribute('data-screen-name', 'Dashboard');

  expect(errors).toEqual([]);
});
