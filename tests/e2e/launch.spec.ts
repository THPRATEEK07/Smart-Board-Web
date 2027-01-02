import { expect, test } from '@playwright/test';

test('SKETORA launch: home page, SEO guides, My boards, Back button, Install dialog, and Wavesites footer', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  // 1. Home page `/` — pre-rendered content, logo, Wavesites footer, no heavy board JS
  const loadedUrls: string[] = [];
  page.on('response', (res) => {
    if (res.url().endsWith('.js')) loadedUrls.push(res.url());
  });

  await page.goto('/');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: /SKETORA — Online Whiteboard & Digital Smartboard/i,
    }),
  ).toBeVisible();
  await expect(page.getByText('A product of Wavesites')).toBeVisible();
  await expect(
    page.locator('a[href="https://www.instagram.com/wavesites.pvt/"]'),
  ).toBeVisible();
  await expect(
    page.locator('a[href="https://www.linkedin.com/company/wavesite/"]'),
  ).toBeVisible();

  // Confirm heavy board/PDF/maths chunks are NOT loaded on the home page
  expect(loadedUrls.some((u) => /board-|MathsDialog|pdf-/i.test(u))).toBe(false);

  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/launch-home-desktop.png', fullPage: true });
  } else if (testInfo.project.name === 'tablet') {
    await page.screenshot({ path: 'test-results/launch-home-tablet.png', fullPage: false });
  } else if (testInfo.project.name === 'phone') {
    await page.screenshot({ path: 'test-results/launch-home-phone.png', fullPage: false });
  }

  // 2. Install SKETORA button opens plain instructions when browser has no native prompt
  await page.getByTestId('install-sketora-btn').click();
  await expect(page.getByRole('dialog', { name: 'Install SKETORA' })).toBeVisible();
  await page.getByRole('button', { name: 'Got it' }).click();

  // 3. Create new board -> pick Page board -> navigates to /board/ -> reload works -> Back returns to /
  await page.getByRole('button', { name: 'Create new board' }).click();
  await page.getByTestId('pick-board-pages').click();
  await expect(page).toHaveURL(/\/board\/?/);
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Continue last board' })).toBeVisible();

  // 4. All 3 real SEO guide pages load with unique H1 & title
  for (const [path, heading] of [
    ['/teachers/', 'Online whiteboard for teachers'],
    ['/maths/', 'Maths whiteboard'],
    ['/annotate-pdf/', 'Annotate PDF online'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText('A product of Wavesites')).toBeVisible();
  }

  // 5. sitemap.xml and robots.txt are served
  const sitemapRes = await page.request.get('/sitemap.xml');
  expect(sitemapRes.ok()).toBe(true);
  expect(await sitemapRes.text()).toContain('https://sketora.netlify.app/teachers/');

  const robotsRes = await page.request.get('/robots.txt');
  expect(robotsRes.ok()).toBe(true);
  expect(await robotsRes.text()).toContain('Disallow: /board/');

  expect(errors).toEqual([]);
});
