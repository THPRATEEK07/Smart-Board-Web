import { expect, test } from '@playwright/test';

test('P11.B Board types: picker cards (Page board / Big canvas), endless grid, Go to my work, Zoom to fit, Export areas & reload', async ({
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

  // 1. Open Home and click Create new board -> large 2-card picker
  await page.goto('/');
  await page.getByRole('button', { name: 'Create new board' }).click();
  await expect(page.getByTestId('pick-board-pages')).toBeVisible();
  await expect(page.getByTestId('pick-board-canvas')).toBeVisible();

  await page.screenshot({
    path: `test-results/board-picker-${testInfo.project.name}.png`,
  });

  // 2. Pick Big canvas -> endless space without page controls
  await page.getByTestId('pick-board-canvas').click();
  await expect(page).toHaveURL(/\/board\/?/);
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await expect(page.getByTestId('pager-capsule')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add page' })).toHaveCount(0);

  // Draw a stroke near the centre
  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  if (!box) throw new Error('Stage missing');
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5, { steps: 10 });
  await page.mouse.up();

  // Enable Dot grid (repeats endlessly!)
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
  } else {
    await page.getByRole('button', { name: 'Pen', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Dot grid' }).click();
  await page.keyboard.press('Escape');

  await page.screenshot({
    path: `test-results/big-canvas-${testInfo.project.name}.png`,
  });

  // Go to my work & Zoom to fit on desktop
  if (testInfo.project.name === 'desktop') {
    await expect(page.getByTestId('go-to-work-btn')).toBeVisible();
    await expect(page.getByTestId('zoom-to-fit-btn')).toBeVisible();
    await page.getByTestId('go-to-work-btn').click();
    await page.getByTestId('zoom-to-fit-btn').click();

    // Check Export shows All content / Selected area
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await expect(page.getByTestId('export-canvas-all')).toBeVisible();
    await expect(page.getByTestId('export-canvas-selection')).toBeDisabled();
    await page.keyboard.press('Escape');
  }

  // Wait for autosave & reload confirms Big canvas persists!
  await page.waitForTimeout(800);
  await page.reload();
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await expect(page.getByTestId('pager-capsule')).toHaveCount(0);

  expect(errors).toEqual([]);
});
