import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('Phase 5: exports PNG and PDF including Hindi text and grid backgrounds', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Export flow verified on desktop');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  // Add Square grid + Hindi text
  await page.getByRole('button', { name: 'Pen', exact: true }).click();
  await page.getByRole('button', { name: 'Square grid' }).click();
  await page.getByRole('button', { name: 'Text tool' }).click();
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.35);
  const editor = page.getByTestId('text-editor-overlay');
  await expect(editor).toBeVisible();
  await editor.fill('नमस्ते भारत — कक्षा 10');
  await editor.press('Control+Enter');
  await expect(editor).toHaveCount(0);

  // Add a second page
  await page.getByRole('button', { name: 'Add page' }).click();

  // Export current page as PNG
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Export' })).toBeVisible();
  await page.getByRole('button', { name: /PNG/i }).click();
  const pngPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG' }).click();
  const pngDownload = await pngPromise;
  expect(pngDownload.suggestedFilename().endsWith('.png')).toBe(true);
  const pngPath = await pngDownload.path();
  expect(pngPath).not.toBeNull();
  if (pngPath) {
    const pngBytes = await readFile(pngPath);
    expect(pngBytes.subarray(0, 4).toString('hex')).toBe('89504e47');
  }

  // Export all pages as PDF
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'PDF', exact: true }).click();
  const pdfPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const pdfDownload = await pdfPromise;
  expect(pdfDownload.suggestedFilename().endsWith('.pdf')).toBe(true);
  const pdfPath = await pdfDownload.path();
  expect(pdfPath).not.toBeNull();
  if (pdfPath) {
    const pdfBytes = await readFile(pdfPath);
    expect(pdfBytes.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  }

  expect(errors).toEqual([]);
});
