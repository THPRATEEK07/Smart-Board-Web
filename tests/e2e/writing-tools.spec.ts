import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('P2.E writing tools: highlighter, palm toggle, laser (unsaved), partial eraser, and Hindi text', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Full P2.E tool suite checked on desktop');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');
  const stage = page.getByTestId('board-stage-container');
  const inkCanvas = stage.locator('canvas').nth(1);
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const blank = await readCanvasDataUrl(inkCanvas);

  // 1. Draw a horizontal stroke with Pen
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.35);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.35, { steps: 16 });
  await page.mouse.up();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);
  const afterPen = await readCanvasDataUrl(inkCanvas);

  // 2. Partial eraser splits stroke cleanly (ink remains on both ends, middle changes)
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await page.getByRole('button', { name: 'Part of stroke' }).click();
  await page.keyboard.press('Escape');
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.4, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(afterPen);
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);

  // 3. Laser pointer never writes to the committed layer
  const beforeLaser = await readCanvasDataUrl(inkCanvas);
  await page.getByRole('button', { name: 'Pen', exact: true }).click();
  await page.getByRole('button', { name: 'Laser pointer' }).click();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.55, { steps: 8 });
  await page.mouse.up();
  expect(await readCanvasDataUrl(inkCanvas)).toBe(beforeLaser);

  // 4. Highlighter + palm toggle check
  await page.getByRole('button', { name: 'Pen', exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Draw with finger' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('switch', { name: 'Draw with finger' }).click();
  await expect(page.getByRole('switch', { name: 'Draw with finger' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.getByRole('button', { name: 'Highlighter' }).click();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(beforeLaser);

  // 5. Text tool with Hindi/Devanagari script
  const beforeText = await readCanvasDataUrl(inkCanvas);
  await page.getByRole('button', { name: 'Pen', exact: true }).click();
  await page.getByRole('button', { name: 'Text tool' }).click();
  await page.mouse.click(box.x + box.width * 0.28, box.y + box.height * 0.62);
  const editor = page.getByTestId('text-editor-overlay');
  await expect(editor).toBeVisible();
  await editor.fill('नमस्ते भारत 123');
  await editor.press('Control+Enter');
  await expect(editor).toHaveCount(0);
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(beforeText);

  await page.screenshot({ path: 'test-results/p2e-writing-tools.png' });

  // 6. Backup stores v2 schema with partial-erased strokes, highlighter, and Hindi text
  await page.getByRole('button', { name: 'Options' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  if (!path) return;
  const parsed = JSON.parse(await readFile(path, 'utf-8')) as {
    project: { schemaVersion: number };
    slides: Array<{
      elements: Array<{ type: string; tool?: string; text?: string }>;
    }>;
  };
  expect(parsed.project.schemaVersion).toBe(2);
  const els = parsed.slides[0]?.elements ?? [];
  expect(els.some((e) => e.type === 'stroke' && e.tool === 'highlighter')).toBe(true);
  expect(els.some((e) => e.type === 'text' && e.text?.includes('नमस्ते भारत'))).toBe(true);
  expect(els.filter((e) => e.type === 'stroke' && e.tool === 'pen').length).toBeGreaterThanOrEqual(2);

  expect(errors).toEqual([]);
});
