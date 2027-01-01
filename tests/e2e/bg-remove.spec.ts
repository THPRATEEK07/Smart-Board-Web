import { expect, test } from '@playwright/test';

// Simple 64x64 white-background PNG with a red square in the centre
async function createTestImageFile(page: import('@playwright/test').Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 120;
    c.height = 120;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 120, 120);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(30, 30, 60, 60);
    return c.toDataURL('image/png').split(',')[1] ?? '';
  });
  return Buffer.from(b64, 'base64');
}

test('P10.B Remove background: Simple slider, Before/After, Erase/Restore, Undo, Done, Use original & lazy model', async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === 'tablet') {
    test.skip();
    return;
  }

  const errors: string[] = [];
  const requestedUrls: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (req) => requestedUrls.push(req.url()));

  await page.goto('/board/');
  await expect(page.getByTestId('board-stage-container')).toBeVisible();

  const pngBuf = await createTestImageFile(page);
  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByTestId('panel-image-file-input').setInputFiles({
      name: 'subject.png',
      mimeType: 'image/png',
      buffer: pngBuf,
    });
  } else {
    await page.getByRole('button', { name: 'Image', exact: true }).click();
    await page.getByTestId('image-file-input').setInputFiles({
      name: 'subject.png',
      mimeType: 'image/png',
      buffer: pngBuf,
    });
  }

  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await page.getByTestId('selection-remove-bg-btn').click();
  await expect(page.getByTestId('remove-bg-modal')).toBeVisible();
  await expect(page.getByTestId('bg-strength-slider')).toBeVisible();

  // Confirm neither u2netp.onnx nor ORT WASM downloaded eagerly!
  expect(requestedUrls.some((u) => /u2netp\.onnx|ort-wasm/i.test(u))).toBe(false);

  // Adjust strength, toggle Before/After, activate Erase brush, Undo
  await page.getByTestId('bg-strength-slider').fill('40');
  await page.getByTestId('bg-before-after-toggle').click();
  await expect(page.getByTestId('bg-before-after-toggle')).toContainText('Before');
  await page.getByTestId('bg-before-after-toggle').click();
  await page.getByTestId('bg-brush-erase').click();
  await expect(page.getByTestId('bg-undo-btn')).toBeEnabled();
  await page.getByTestId('bg-undo-btn').click();

  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/bg-remove-desktop.png' });
  } else {
    await page.screenshot({ path: 'test-results/bg-remove-phone.png' });
  }

  // Save transparent PNG
  await page.getByTestId('bg-apply-btn').click();
  await expect(page.getByTestId('remove-bg-modal')).toBeHidden();

  // Reopen & verify "Use original" button is preserved!
  await page.getByTestId('selection-remove-bg-btn').click();
  await expect(page.getByTestId('bg-use-original-btn')).toBeVisible();
  await page.getByTestId('bg-mode-smart').click();
  await expect(page.getByTestId('bg-run-smart-btn')).toBeVisible();
  await page.getByTestId('bg-use-original-btn').click();
  await expect(page.getByTestId('remove-bg-modal')).toBeHidden();

  expect(errors).toEqual([]);
});
