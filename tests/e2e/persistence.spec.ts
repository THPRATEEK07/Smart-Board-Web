import { expect, test } from '@playwright/test';

async function drawLine(
  page: import('@playwright/test').Page,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 8 });
  await page.mouse.up();
}

test('reload restores drawn stroke, board name, and added page', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.getByTestId('save-status')).toBeVisible();

  if (testInfo.project.name !== 'phone') {
    const title = page.getByLabel('Board name');
    await title.fill('Science Chapter 3');
    await title.press('Enter');
  }

  const stage = page.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const blank = await stage.screenshot();
  await drawLine(
    page,
    box.x + box.width * 0.25,
    box.y + box.height * 0.5,
    box.x + box.width * 0.75,
    box.y + box.height * 0.5,
  );
  const drawn = await stage.screenshot();
  expect(Buffer.compare(blank, drawn)).not.toBe(0);

  if (testInfo.project.name !== 'desktop') {
    await page.getByRole('button', { name: 'Pages' }).click();
  }
  await page.getByRole('button', { name: 'Add page' }).click();
  if (testInfo.project.name !== 'desktop') {
    await page.getByRole('button', { name: 'Pages' }).click();
  }
  await expect(page.getByRole('button', { name: 'Open page 2' })).toBeVisible();

  // Wait for debounced autosave (~1s) to finish
  await page.waitForTimeout(1400);
  if (testInfo.project.name !== 'phone') {
    await expect(page.getByTestId('save-status')).toContainText('Saved');
  }

  await page.reload();
  await expect(page.getByTestId('save-status')).toBeVisible();

  if (testInfo.project.name !== 'phone') {
    await expect(page.getByLabel('Board name')).toHaveValue('Science Chapter 3');
  }

  if (testInfo.project.name !== 'desktop') {
    await page.getByRole('button', { name: 'Pages' }).click();
  }
  await expect(page.getByRole('button', { name: 'Open page 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Open page 1' }).click();
  const afterReload = await stage.screenshot();
  expect(Buffer.compare(blank, afterReload)).not.toBe(0);
  expect(errors).toEqual([]);
});

test('closing the tab mid-stroke keeps previously saved work intact', async ({
  context,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop',
    'Run multi-tab / mid-stroke once on desktop',
  );

  const tab1 = await context.newPage();
  await tab1.goto('/');
  await expect(tab1.getByTestId('save-status')).toContainText('Saved');

  const stage = tab1.getByTestId('board-stage-container');
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const blank = await stage.screenshot();
  await drawLine(
    tab1,
    box.x + box.width * 0.2,
    box.y + box.height * 0.45,
    box.x + box.width * 0.7,
    box.y + box.height * 0.45,
  );
  await tab1.waitForTimeout(1400);
  await expect(tab1.getByTestId('save-status')).toContainText('Saved');

  // Begin a second stroke WITHOUT releasing mouse (mid-stroke close)
  await tab1.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.6);
  await tab1.mouse.down();
  await tab1.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6, {
    steps: 5,
  });
  await tab1.close();

  const tab2 = await context.newPage();
  const errors: string[] = [];
  tab2.on('pageerror', (error) => errors.push(error.message));
  await tab2.goto('/');
  await expect(tab2.getByTestId('save-status')).toContainText('Saved');
  const restored = await tab2.getByTestId('board-stage-container').screenshot();
  expect(Buffer.compare(blank, restored)).not.toBe(0);
  expect(errors).toEqual([]);
  await tab2.close();
});

test('opening a second tab on the same project opens it view only', async ({
  context,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop',
    'Run two-tab lock test once on desktop',
  );

  const tab1 = await context.newPage();
  await tab1.goto('/');
  await expect(tab1.getByTestId('save-status')).toContainText('Saved');
  await expect(tab1.getByTestId('readonly-banner')).toHaveCount(0);

  const tab2 = await context.newPage();
  await tab2.goto('/');
  await expect(tab2.getByTestId('readonly-banner')).toBeVisible();
  await expect(tab2.getByRole('button', { name: 'Pen', exact: true })).toBeDisabled();
  await expect(tab2.getByRole('button', { name: 'Add page' })).toBeDisabled();

  await tab2.close();
  await tab1.close();
});
