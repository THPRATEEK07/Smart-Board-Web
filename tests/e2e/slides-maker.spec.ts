import { expect, test } from '@playwright/test';

test('Create slides (Stages 1 & 2): wizard, text options, sub-heading, auto continuation, templates, extras, undo/redo, My presentations, exports, Open in Smartboard', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const requestedScripts: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (req) => {
    if (req.resourceType() === 'script') requestedScripts.push(req.url());
  });

  // 1. Open from the Home page large button
  await page.goto('/');
  await expect(page.getByTestId('home-create-slides-btn')).toBeVisible();
  await page.getByTestId('home-create-slides-btn').click();
  await expect(page).toHaveURL(/\/slides\/?/);

  // 2. Step 1: Design — pick Chalkboard green theme
  await page.getByTestId('theme-chalkboard-green').click();

  if (testInfo.project.name === 'phone') {
    await page.getByRole('tab', { name: '4. Extras' }).click();
    await page.screenshot({ path: 'test-results/slides-maker-stage2-phone.png', fullPage: true });
    expect(errors).toEqual([]);
    return;
  }

  if (testInfo.project.name === 'tablet') {
    await page.screenshot({ path: 'test-results/slides-maker-tablet.png', fullPage: false });
    expect(errors).toEqual([]);
    return;
  }

  // 3. Step 2: Headline + Sub-heading + shared TextFormatToolbar
  await page.getByTestId('wizard-next-btn').click();
  await page.getByTestId('headline-text-input').fill('Science Lesson — विज्ञान');
  await page.getByTestId('subheading-text-input').fill('Class 9 · Chapter 6');
  await page.getByTestId('style-toggle-heading').click();
  await expect(page.getByRole('toolbar', { name: 'Text formatting' })).toBeVisible();
  await page.getByTestId('text-color-custom').fill('#2563EB');
  await expect(page.getByTestId('text-contrast-warning')).toBeVisible();
  await page.getByRole('button', { name: 'Reset to theme' }).first().click();
  await page.getByTestId('wizard-next-btn').click();

  // 4. Add a second slide with Points overflowing onto a "(continued)" slide
  await page.getByTestId('maker-add-slide-btn').click();
  await page.getByTestId('headline-bar-yes').click();
  await page.getByTestId('headline-text-input').fill('Photosynthesis Notes');
  await page.getByTestId('subheading-text-input').fill('How plants make food');
  await page.getByTestId('wizard-next-btn').click();

  for (let i = 0; i < 18; i += 1) {
    if (i >= 2) await page.getByTestId('add-point-btn').click();
    await page
      .getByTestId(`point-input-${i}`)
      .fill(
        `Point ${i + 1}: Plants absorb sunlight through chlorophyll and convert water and carbon dioxide into glucose.`,
      );
  }
  await expect(page.getByTestId('continuation-pager')).toBeVisible();

  // 5. Add a Lesson Template (Objectives)
  await page.getByTestId('maker-templates-btn').click();
  await page.getByTestId('template-objectives').click();
  await expect(page.getByRole('heading', { name: '3. Content' })).toBeVisible();

  // Test Undo/Redo on template addition
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();

  // 6. Step 4: Extras — page numbers, footer, quick shape
  await page.getByTestId('wizard-next-btn').click();
  await expect(page.getByRole('heading', { name: '4. Extras' })).toBeVisible();
  await page.getByTestId('extras-page-numbers-toggle').check();
  await page.getByTestId('extras-footer-input').fill('SKETORA Classroom Demo');
  await page.getByTestId('extras-shape-btn').click();
  await page.getByRole('button', { name: 'Circle', exact: true }).click();

  await page.screenshot({ path: 'test-results/slides-maker-stage2-desktop.png', fullPage: false });

  // Wait for autosave to complete and verify My presentations shows it
  await page.waitForTimeout(900);
  await page.getByTestId('my-presentations-btn').click();
  await expect(page.getByRole('dialog', { name: 'My presentations' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start new presentation' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).first().click();

  // 7. Verify Download dialog shows PDF, PPTX, PNG & pptxgenjs was NOT eagerly loaded!
  const pptxLoadedEarly = requestedScripts.some((u) => /pptx/i.test(u));
  expect(pptxLoadedEarly).toBe(false);
  await page.getByTestId('slides-export-btn').click();
  await expect(page.getByTestId('export-slides-pdf')).toBeVisible();
  await expect(page.getByTestId('export-slides-pptx')).toBeVisible();
  await expect(page.getByTestId('export-slides-png')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).first().click();

  // 8. Open in Smartboard as a new board (editable text & shapes)
  await page.getByTestId('open-in-smartboard-btn').click();
  await page.getByTestId('open-as-new-board-btn').click();
  await expect(page).toHaveURL(/\/board\/?/);
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await expect(page.getByText('1/4')).toBeVisible({ timeout: 5000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/slides-maker-stage2-board.png' });

  // Reload confirms persistence in IndexedDB
  await page.reload();
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await expect(page.getByText('1/4')).toBeVisible({ timeout: 5000 });

  expect(errors).toEqual([]);
});
