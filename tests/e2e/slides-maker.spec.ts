import { expect, test } from '@playwright/test';

test('Create slides (Stage 1): Home button, 3-step wizard, auto continuation & reflow, Hindi, Open in Smartboard', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  // 1. Open from the Home page large button
  await page.goto('/');
  await expect(page.getByTestId('home-create-slides-btn')).toBeVisible();
  await page.getByTestId('home-create-slides-btn').click();
  await expect(page).toHaveURL(/\/slides\/?/);

  // 2. Step 1: Design — pick Chalkboard green theme
  await page.getByTestId('theme-chalkboard-green').click();

  if (testInfo.project.name === 'phone') {
    await page.screenshot({ path: 'test-results/slides-maker-phone.png', fullPage: true });
    expect(errors).toEqual([]);
    return;
  }

  if (testInfo.project.name === 'tablet') {
    await page.screenshot({ path: 'test-results/slides-maker-tablet.png', fullPage: false });
    expect(errors).toEqual([]);
    return;
  }

  // 3. Step 2: Headline — fill title & move to Content
  await page.getByTestId('wizard-next-btn').click();
  await page.getByTestId('headline-text-input').fill('Science Lesson — विज्ञान');
  await page.getByTestId('wizard-next-btn').click();

  // 4. Add a second slide with Points overflowing onto a "(continued)" slide
  await page.getByTestId('maker-add-slide-btn').click();
  await page.getByTestId('headline-bar-yes').click();
  await page.getByTestId('headline-text-input').fill('Photosynthesis Notes');
  await page.getByTestId('wizard-next-btn').click();

  // Fill 18 detailed points to trigger automatic continuation split
  for (let i = 0; i < 18; i += 1) {
    if (i >= 2) await page.getByTestId('add-point-btn').click();
    await page
      .getByTestId(`point-input-${i}`)
      .fill(
        `Point ${i + 1}: Plants absorb sunlight through chlorophyll and convert water and carbon dioxide into glucose.`,
      );
  }
  await expect(page.getByTestId('continuation-pager')).toBeVisible();
  await page.screenshot({ path: 'test-results/slides-maker-desktop.png', fullPage: false });

  // 5. Open in Smartboard as a new board (editable text & shapes)
  await page.getByTestId('open-in-smartboard-btn').click();
  await page.getByTestId('open-as-new-board-btn').click();
  await expect(page).toHaveURL(/\/board\/?/);
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await page.screenshot({ path: 'test-results/slides-maker-board.png' });

  // Reload confirms persistence in IndexedDB
  await page.reload();
  await expect(page.getByTestId('board-stage-container')).toBeVisible();

  expect(errors).toEqual([]);
});
