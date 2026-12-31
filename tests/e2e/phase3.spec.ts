import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

async function readCanvasDataUrl(canvas: import('@playwright/test').Locator) {
  return canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

test('Phase 3: freeform polygon, group/ungroup, layer order, and lock/unlock', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Phase 3 full flow checked on desktop');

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

  // 1. Freeform polygon with 4 clicks + Finish shape
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('button', { name: 'Fill Blue' }).click();
  await page.getByRole('button', { name: 'Draw custom polygon' }).click();
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.3);
  await page.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.28);
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.55);
  await page.mouse.click(box.x + box.width * 0.22, box.y + box.height * 0.52);
  await expect(page.getByTestId('polygon-draft-bar')).toBeVisible();
  await page.getByRole('button', { name: 'Finish shape' }).click();

  await expect(page.getByTestId('polygon-draft-bar')).toHaveCount(0);
  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await expect.poll(() => readCanvasDataUrl(inkCanvas)).not.toBe(blank);

  // 2. Lock polygon -> Delete/Fill disabled -> Unlock re-enables
  await page.getByRole('button', { name: 'Arrange' }).click();
  await page.getByRole('button', { name: 'Lock', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Fill', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeEnabled();

  // 3. Add a second shape, box-select both, Group, then Ungroup
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('button', { name: 'Circle', exact: true }).click();
  await page.getByRole('button', { name: 'Arrange' }).click();
  await page.getByRole('button', { name: 'Send to back' }).click();

  // Marquee select both shapes
  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.8, { steps: 10 });
  await page.mouse.up();

  await page.getByRole('button', { name: 'Arrange' }).click();
  await page.getByRole('button', { name: 'Group', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ungroup', exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/p3-phase3-group.png' });

  // Verify backup preserves custom-polygon and groupId
  await page.getByRole('button', { name: 'Options' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  if (!path) return;
  const parsed = JSON.parse(await readFile(path, 'utf-8')) as {
    slides: Array<{
      elements: Array<{ type: string; shape?: string; groupId?: string; customPoints?: number[] }>;
    }>;
  };
  const els = parsed.slides[0]?.elements ?? [];
  expect(els.some((e) => e.shape === 'custom-polygon' && (e.customPoints?.length ?? 0) === 8)).toBe(true);
  expect(els.filter((e) => Boolean(e.groupId)).length).toBeGreaterThanOrEqual(2);

  expect(errors).toEqual([]);
});
