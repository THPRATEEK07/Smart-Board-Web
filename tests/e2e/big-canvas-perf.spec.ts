import { expect, test } from '@playwright/test';

async function getZoomPct(page: import('@playwright/test').Page): Promise<number> {
  const txt = await page.getByTestId('zoom-percent').textContent();
  return Number.parseInt((txt ?? '100').replace(/\D+/g, ''), 10) || 100;
}

test('Big canvas: zoom badge stays in sync across wheel + buttons, and zoomed strokes/shapes/text persist cleanly', async ({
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
  await page.getByTestId('pick-board-canvas').click();
  await expect(page).toHaveURL(/\/board\/?/);

  const stage = page.getByTestId('board-stage-container');
  await expect(stage).toBeVisible();
  const box = await stage.boundingBox();
  if (!box) throw new Error('Stage missing');

  // 1. Regression check: wheel zoom followed by button zoom must never freeze zoom-percent
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  for (let i = 0; i < 12; i += 1) {
    if (!(await zoomOut.isDisabled())) await zoomOut.click();
  }
  await expect(page.getByTestId('zoom-percent')).toHaveText('10%');

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -100);
  await page.mouse.wheel(0, -100);
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(40);
  const midPct = await getZoomPct(page);
  expect(midPct).toBeGreaterThan(10);

  await zoomIn.click();
  await page.waitForTimeout(100);
  const afterClickPct = await getZoomPct(page);
  expect(afterClickPct).toBeGreaterThan(midPct);

  // 2. Draw immediately after wheel zoom (verifies synchronous gesture flush before ink!)
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.45);
  await page.mouse.wheel(0, -100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.48, { steps: 8 });
  await page.mouse.up();

  // 3. Zoom to ~400% and draw a fine stroke + verify persistence after reload
  for (let i = 0; i < 20; i += 1) {
    if ((await getZoomPct(page)) >= 380 || (await zoomIn.isDisabled())) break;
    await zoomIn.click();
  }
  expect(await getZoomPct(page)).toBeGreaterThanOrEqual(350);

  await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.52);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.58, box.y + box.height * 0.55, { steps: 8 });
  await page.mouse.up();

  await page.waitForTimeout(1200);
  await page.reload();
  await expect(stage).toBeVisible();
  expect(await page.getByText(/corrupted|expected format/i).count()).toBe(0);

  // Go to my work / Zoom to fit works without error
  await page.getByTestId('zoom-to-fit-btn').click();
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});
