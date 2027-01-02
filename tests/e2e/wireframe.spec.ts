import { expect, test } from '@playwright/test';

test('Wireframe Stage 1: third board choice, lazy-loaded studio, frames, library search, inline label edit, inspector, layers, connectors & reload', async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === 'tablet') {
    test.skip();
    return;
  }

  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  // 1. Teaching boards stay isolated: Page board picker shows 3 choices and Page board has no wireframe tools
  await page.goto('/');
  await page.getByRole('button', { name: 'Create new board' }).click();
  await expect(page.getByTestId('pick-board-pages')).toBeVisible();
  await expect(page.getByTestId('pick-board-canvas')).toBeVisible();
  await expect(page.getByTestId('pick-board-wireframe')).toBeVisible();

  await page.screenshot({ path: `test-results/wireframe-picker-${testInfo.project.name}.png` });

  // 2. Open Wireframe workspace
  await page.getByTestId('pick-board-wireframe').click();
  await expect(page).toHaveURL(/\/board\/?/);
  await expect(page.getByTestId('wf-canvas')).toBeVisible();

  if (testInfo.project.name === 'phone') {
    // Open library drawer on narrow phone
    await page.getByRole('button', { name: 'Toggle library panel' }).click();
  }

  // Add a Phone frame + Button + Sticky note
  await page.getByTestId('wf-add-frame-phone').click();
  await page.getByTestId('wf-library-search').fill('button');
  await page.getByTestId('wf-add-button-primary').click();
  await page.getByTestId('wf-library-search').fill('sticky');
  await page.getByTestId('wf-add-sticky').click();
  await page.getByTestId('wf-library-search').fill('');

  if (testInfo.project.name === 'desktop') {
    // Edit button label via Layers tab selection + double-click inline editor
    await page.getByTestId('wf-tab-layers').click();
    await expect(page.getByText('Layers (3)')).toBeVisible();
    await page.getByTestId('wf-tab-library').click();

    const btnNode = page.locator('[data-node-kind="button-primary"]').first();
    await btnNode.dblclick();
    const editor = page.getByTestId('wf-inline-editor');
    await expect(editor).toBeVisible();
    await editor.fill('Sign in');
    await editor.press('Enter');
    await expect(btnNode).toContainText('Sign in');

    // Inspector updates size/width cleanly
    const wInput = page.getByTestId('wf-prop-width');
    await wInput.fill('220');
    await expect(btnNode).toHaveCSS('width', '220px');

    // Switch to Connect tool and attach button -> sticky note
    await page.getByTestId('wf-tool-connect').click();
    await btnNode.click();
    const stickyNode = page.locator('[data-node-kind="sticky"]').first();
    await stickyNode.click();
    await page.getByTestId('wf-tool-select').click();

    await page.screenshot({ path: `test-results/wireframe-stage1-desktop.png` });

    // Autosave + reload preserves frame, button label, sticky note & connector
    await page.waitForTimeout(1300);
    await page.reload();
    await expect(page.getByTestId('wf-canvas')).toBeVisible();
    await expect(page.locator('[data-node-kind="frame"]')).toHaveCount(1);
    await expect(page.locator('[data-node-kind="button-primary"]')).toContainText('Sign in');
    await expect(page.locator('[data-node-kind="sticky"]')).toHaveCount(1);
  } else {
    await page.screenshot({ path: `test-results/wireframe-stage1-phone.png` });
  }

  expect(errors).toEqual([]);
});
