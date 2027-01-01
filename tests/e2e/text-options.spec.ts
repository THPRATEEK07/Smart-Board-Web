import { expect, test } from '@playwright/test';

test('Text options: size presets/plus/custom, fonts, bold/italic/underline/align, Style on selected text, undo, and reload', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Full text formatting flow verified on desktop');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');

  // 1. Open Text tool via Pen popup -> Text
  await page.getByRole('button', { name: 'Pen', exact: true }).click();
  await page.getByRole('button', { name: 'Text' }).click();

  // Click board centre to start typing
  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.45);

  const editor = page.getByTestId('text-editor-overlay');
  await expect(editor).toBeVisible();
  await expect(page.getByTestId('text-format-toolbar')).toBeVisible();

  // Type English + Hindi text
  await editor.fill('Hello नमस्ते');

  // Change font (verifying all 7 fonts appear in the picker)
  await page.getByTestId('text-font-trigger').click();
  const fontList = page.getByTestId('text-font-list');
  await expect(fontList).toBeVisible();
  await expect(fontList.getByRole('option')).toHaveCount(7);
  await page.getByTestId('text-font-lora').click();

  // Size dropdown -> 48, then + -> 50
  await page.getByTestId('text-size-select').selectOption('48');
  await page.getByTestId('text-size-plus').click();
  await expect(page.getByTestId('text-size-input')).toHaveValue('50');

  // Toggle bold, italic, underline, center align while typing
  await page.getByTestId('text-bold-btn').click();
  await page.getByTestId('text-italic-btn').click();
  await page.getByTestId('text-underline-btn').click();
  await page.getByTestId('text-align-center').click();
  await page.screenshot({ path: 'test-results/text-options-editing.png' });

  // Commit with Ctrl+Enter
  await editor.press('Control+Enter');
  await expect(editor).toBeHidden();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // 2. Change style on already-selected text without dragging -> Undo works
  await page.getByRole('button', { name: 'Text style' }).click();
  await expect(page.getByTestId('selection-text-style-popover')).toBeVisible();
  await page.getByTestId('text-size-select').selectOption('72');
  await expect(page.getByTestId('text-size-input')).toHaveValue('72');
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('text-size-input')).toHaveValue('50');

  // Wait for autosave, reload, and confirm zero errors
  await expect(page.getByText('Saved')).toBeVisible({ timeout: 6000 });
  await page.reload();
  await expect(page.getByTestId('board-stage-container')).toBeVisible();

  expect(errors).toEqual([]);
});
