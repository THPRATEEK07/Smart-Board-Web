import { readFile } from 'node:fs/promises';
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

test('saves a backup copy, reopens it as a new copy, and rejects damaged files', async ({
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
    await title.fill('Fractions lesson');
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

  const openOptionsIfNeeded = async () => {
    if (testInfo.project.name !== 'desktop') {
      await page.getByRole('button', { name: 'Options' }).click();
    }
  };
  const closeOptionsIfNeeded = async () => {
    if (testInfo.project.name === 'phone') {
      await page.keyboard.press('Escape');
    } else if (testInfo.project.name === 'tablet') {
      await page.getByRole('button', { name: 'Options' }).click();
    }
  };

  // Save a copy
  await openOptionsIfNeeded();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  if (!downloadPath) return;
  const savedJson = await readFile(downloadPath, 'utf-8');
  const parsedSaved = JSON.parse(savedJson) as {
    project: { id: string; name: string };
  };
  expect(parsedSaved.project.id).toBeTruthy();

  // Clear current page so we can prove reopening restores the drawing
  await page.getByRole('button', { name: 'Clear page' }).click();
  await closeOptionsIfNeeded();
  const cleared = await stage.screenshot();
  expect(Buffer.compare(blank, cleared)).toBe(0);

  // Try a damaged file first -> plain error message, board stays intact
  await openOptionsIfNeeded();
  await page.getByTestId('backup-file-input').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{broken json'),
  });
  await expect(page.getByRole('alert')).toContainText('damaged');

  // Reopen the valid saved backup -> opens as a new copy with drawing restored
  await openOptionsIfNeeded();
  await page.getByTestId('backup-file-input').setInputFiles({
    name: download.suggestedFilename(),
    mimeType: 'application/json',
    buffer: Buffer.from(savedJson),
  });
  await expect(page.getByRole('status').last()).toContainText(
    'Opened backup as a new copy.',
  );
  if (testInfo.project.name !== 'phone') {
    await expect(page.getByLabel('Board name')).toHaveValue('Fractions lesson (copy)');
  }
  const reopened = await stage.screenshot();
  expect(Buffer.compare(blank, reopened)).not.toBe(0);

  // Confirm backup copy survived a reload too
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByTestId('save-status')).toBeVisible();
  const afterReload = await stage.screenshot();
  expect(Buffer.compare(blank, afterReload)).not.toBe(0);
  expect(errors).toEqual([]);
});
