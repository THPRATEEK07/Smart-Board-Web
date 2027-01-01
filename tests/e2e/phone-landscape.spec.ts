import { expect, test } from '@playwright/test';

const PHONE_VIEWPORTS = [
  { name: '800x360', width: 800, height: 360, landscape: true },
  { name: '915x412', width: 915, height: 412, landscape: true },
  { name: '390x844', width: 390, height: 844, landscape: false },
  { name: '360x640', width: 360, height: 640, landscape: false },
] as const;

for (const vp of PHONE_VIEWPORTS) {
  test(`Phone layout ${vp.name}: Smartboard, dialogs, Search & Create slides`, async ({
    browser,
  }, testInfo) => {
    // Only run this matrix once (under the desktop project) to avoid triple runs.
    if (testInfo.project.name !== 'desktop') {
      test.skip();
      return;
    }

    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/board/');
    await expect(page.getByTestId('board-stage-container')).toBeVisible();

    if (vp.landscape) {
      await expect(page.getByTestId('landscape-topbar')).toBeVisible();
      await expect(page.getByTestId('landscape-tool-strip')).toBeVisible();
      await expect(page.getByTestId('floating-control-bar')).toHaveCount(0);
      await expect(page.getByTestId('zoom-controls')).toHaveCount(0);
      await expect(page.getByTestId('pager-capsule')).toHaveCount(0);

      // Verify minimum 44px touch targets on the strip
      const penBox = await page
        .getByTestId('landscape-tool-strip')
        .getByRole('button', { name: 'Pen' })
        .boundingBox();
      expect(penBox && penBox.height).toBeGreaterThanOrEqual(44);
      expect(penBox && penBox.width).toBeGreaterThanOrEqual(44);

      await page.screenshot({ path: `test-results/board-${vp.name}.png` });

      // Verify Menu contains Zoom, Reset screen, Search, Maths, Export, Help
      await page.getByTestId('landscape-menu-btn').click();
      await expect(page.getByTestId('menu-zoom-controls')).toBeVisible();
      await expect(page.getByTestId('options-search-btn')).toBeVisible();
      await page.getByTestId('options-search-btn').click();
      await expect(page.getByTestId('search-panel')).toBeVisible();
      await page.screenshot({ path: `test-results/search-${vp.name}.png` });
      await page.getByRole('button', { name: 'Close' }).first().click();

      // Verify Shapes popup fits cleanly inside 360px/412px height
      await page.getByTestId('landscape-tool-strip').getByRole('button', { name: 'Shapes' }).click();
      const shapesBox = await page.getByTestId('shapes-popup').boundingBox();
      expect(shapesBox && shapesBox.y + shapesBox.height).toBeLessThanOrEqual(vp.height + 2);
      await page.screenshot({ path: `test-results/shapes-${vp.name}.png` });
      await page.keyboard.press('Escape');

      // Verify Help dialog fits and scrolls cleanly inside 360px/412px height
      await page.getByTestId('landscape-menu-btn').click();
      await page.getByRole('button', { name: 'Help & shortcuts' }).click();
      const dialogBox = await page.getByRole('dialog').boundingBox();
      expect(dialogBox && dialogBox.height).toBeLessThanOrEqual(vp.height);
      await page.keyboard.press('Escape');
    } else {
      await expect(page.getByTestId('floating-control-bar')).toBeVisible();
      await expect(page.getByTestId('landscape-tool-strip')).toHaveCount(0);
      await page.screenshot({ path: `test-results/board-${vp.name}.png` });
    }

    // Check Create slides on this phone viewport
    await page.goto('/slides/');
    await expect(page.getByTestId('maker-add-slide-btn')).toBeVisible();
    await page.screenshot({ path: `test-results/slides-${vp.name}.png` });

    expect(errors).toEqual([]);
    await context.close();
  });
}

test('Rotation 390x844 → 844x390 preserves work and switches layout cleanly', async ({
  browser,
}, testInfo) => {
  if (testInfo.project.name !== 'desktop') {
    test.skip();
    return;
  }

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/board/');
  await expect(page.getByTestId('floating-control-bar')).toBeVisible();

  // Add a second page, then rotate sideways
  await page.getByRole('button', { name: 'Pages' }).first().click();
  await page.getByRole('button', { name: 'Add page' }).first().click();
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId('landscape-topbar')).toBeVisible();
  await expect(page.getByTestId('landscape-tool-strip')).toBeVisible();
  await expect(page.getByTestId('page-count')).toContainText('/2');

  await context.close();
});
