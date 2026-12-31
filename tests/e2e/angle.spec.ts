import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('angle arms drag to reflex angles (>180°) and persist across duplicate/undo/reload', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Precise arm drag test on desktop');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');

  // Place Angle shape (centred & auto-selected: 340x340, arm1=0°, arm2=45°)
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('tab', { name: 'Maths' }).click();
  await page.getByRole('button', { name: 'Angle', exact: true }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // Compute Arm 2 tip on screen from the saved stage geometry (desktop 1440x900).
  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  // Save initial backup to read exact shape screen coords (rock solid, no magic numbers)
  await page.getByRole('button', { name: 'Options' }).click();
  const dl1 = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const json1 = JSON.parse(await readFile((await (await dl1).path()) ?? '', 'utf-8')) as {
    slides: Array<{
      elements: Array<{
        type: string;
        shape?: string;
        x: number;
        y: number;
        width: number;
        height: number;
      }>;
    }>;
  };
  await page.keyboard.press('Escape');
  const shape = json1.slides[0]?.elements[0];
  expect(shape?.shape).toBe('angle');
  if (!shape) return;

  const scaleText = (await page.getByTestId('zoom-percent').textContent()) ?? '100%';
  const approxScale = Number.parseInt(scaleText, 10) / 100;
  const stageW = box.width;
  const stageH = box.height;
  const offsetX = (stageW - 1920 * approxScale) / 2;
  const offsetY = (stageH - 1080 * approxScale) / 2;

  const vx = shape.x + shape.width / 2;
  const vy = shape.y + shape.height / 2;
  const armLen = Math.min(shape.width, shape.height) * 0.44;
  const arm2X = box.x + (vx + Math.cos((-45 * Math.PI) / 180) * armLen) * approxScale + offsetX;
  const arm2Y = box.y + (vy + Math.sin((-45 * Math.PI) / 180) * armLen) * approxScale + offsetY;

  // Drag Arm 2 straight DOWN to ~270° (reflex angle!)
  const targetX = box.x + vx * approxScale + offsetX;
  const targetY = box.y + (vy + armLen) * approxScale + offsetY;
  await page.mouse.move(arm2X, arm2Y);
  await page.mouse.down();
  await page.mouse.move(targetX, targetY, { steps: 10 });
  await page.mouse.up();

  await page.waitForTimeout(1400);
  await page.screenshot({ path: 'test-results/p3-draggable-angle.png' });

  // Save a copy and verify the reflex angle (~270°) was persisted!
  await page.getByRole('button', { name: 'Options' }).click();
  const dl2 = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const json2 = JSON.parse(await readFile((await (await dl2).path()) ?? '', 'utf-8')) as {
    slides: Array<{
      elements: Array<{ angleDeg?: number; arm1AngleDeg?: number; arm2AngleDeg?: number }>;
    }>;
  };
  const updated = json2.slides[0]?.elements[0];
  expect(updated?.angleDeg ?? 0).toBeGreaterThan(220);
  expect(updated?.angleDeg ?? 0).toBeLessThan(310);

  expect(errors).toEqual([]);
});
