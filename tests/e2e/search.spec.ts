import { expect, test } from '@playwright/test';

// 1x1 transparent PNG bytes returned for mocked Wikimedia image fetches
const MOCK_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('P10.A Search panel: Images (Wikimedia/Openverse), Articles (EN/HI), credit line, Google link & Take photo', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    // Ignore the intentional mocked Openverse 429 console message
    if (m.type() === 'error' && !m.text().includes('429 (Too Many Requests)')) {
      errors.push(m.text());
    }
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.route('https://commons.wikimedia.org/w/api.php**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        query: {
          pages: {
            1: {
              pageid: 1,
              title: 'File:Water_cycle_diagram.png',
              imageinfo: [
                {
                  url: 'https://upload.wikimedia.org/mock-water-cycle.png',
                  thumburl: 'https://upload.wikimedia.org/mock-water-cycle.png',
                  width: 600,
                  height: 400,
                  mime: 'image/png',
                  descriptionurl: 'https://commons.wikimedia.org/wiki/File:Water_cycle_diagram.png',
                  extmetadata: {
                    Artist: { value: 'Edu Artist' },
                    LicenseShortName: { value: 'CC BY 4.0' },
                    Categories: { value: 'Hydrology' },
                  },
                },
              ],
            },
          },
        },
      }),
    }),
  );

  await page.route('https://upload.wikimedia.org/mock-water-cycle.png', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: MOCK_PNG,
    }),
  );

  await page.route('https://api.openverse.org/v1/images/**', (route) =>
    route.fulfill({ status: 429, headers: { 'retry-after': '60' }, body: '{}' }),
  );

  await page.route('https://hi.wikipedia.org/w/api.php**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        query: {
          search: [{ pageid: 55, title: 'जल चक्र', snippet: 'पृथ्वी पर जल का निरंतर प्रवाह।' }],
        },
      }),
    }),
  );

  await page.route('https://hi.wikipedia.org/api/rest_v1/page/summary/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        title: 'जल चक्र',
        extract:
          'जल चक्र पृथ्वी पर पानी की निरंतर गति है। सूर्य की गर्मी से पानी भाप बनता है। बादल ठंडे होकर बारिश के रूप में बरसते हैं। यह पानी फिर नदियों और समुद्रों में लौट जाता है।',
        content_urls: { desktop: { page: 'https://hi.wikipedia.org/wiki/जल_चक्र' } },
      }),
    }),
  );

  await page.goto('/board/');
  await expect(page.getByTestId('board-stage-container')).toBeVisible();

  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByTestId('options-search-btn').click();
    await expect(page.getByTestId('search-panel')).toBeVisible();
    await page.getByTestId('search-tab-articles').click();
    await page.getByTestId('search-lang-hi').click();
    await page.getByTestId('search-query-input').fill('जल चक्र');
    await page.getByTestId('search-submit-btn').click();
    await page.getByTestId('search-article-hit').first().click();
    await page.getByTestId('summary-sentence-0').click();
    await page.getByTestId('summary-sentence-2').click();
    await expect(page.getByTestId('add-article-selection-btn')).toHaveText('Add selected (2)');
    await page.screenshot({ path: 'test-results/search-article-phone.png' });
    expect(errors).toEqual([]);
    return;
  }

  await page.getByTestId('topbar-search-btn').click();
  await expect(page.getByTestId('search-panel')).toBeVisible();
  await expect(page.getByTestId('search-take-photo-btn')).toBeVisible();
  await expect(page.getByTestId('search-google-btn')).toBeVisible();

  // Search Wikimedia Commons images
  await page.getByTestId('search-query-input').fill('water cycle');
  await page.getByTestId('search-submit-btn').click();
  await expect(page.getByTestId('search-image-result').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/search-panel-desktop.png' });

  // Openverse rate-limit plain message
  await page.getByTestId('search-source-openverse').click();
  await expect(page.getByRole('alert')).toContainText(/limit/i);

  // Switch back & insert Wikimedia image (saves local copy + credit line)
  await page.getByTestId('search-source-wikimedia').click();
  await page.getByTestId('search-image-result').first().click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // Hindi Wikipedia Articles tab — tappable sentences (।), disabled buttons, keyboard & Clear
  await page.getByTestId('topbar-search-btn').click();
  await page.getByTestId('search-tab-articles').click();
  await page.getByTestId('search-lang-hi').click();
  await page.getByTestId('search-query-input').fill('जल चक्र');
  await page.getByTestId('search-submit-btn').click();
  await page.getByTestId('search-article-hit').first().click();
  await expect(page.getByTestId('article-summary-text')).toContainText('जल चक्र');

  // Verify user-select is text (not none!)
  const userSelect = await page
    .getByTestId('summary-sentence-0')
    .evaluate((el) => window.getComputedStyle(el).userSelect);
  expect(userSelect).toBe('text');

  // Initially disabled (no red error!)
  await expect(page.getByTestId('add-article-selection-btn')).toBeDisabled();
  await expect(page.getByTestId('clear-article-selection-btn')).toBeDisabled();

  // Tap sentence 2, then sentence 0, toggle off, toggle back via keyboard Enter
  await page.getByTestId('summary-sentence-2').click();
  await page.getByTestId('summary-sentence-0').click();
  await expect(page.getByTestId('add-article-selection-btn')).toHaveText('Add selected (2)');
  await page.getByTestId('summary-sentence-0').click();
  await expect(page.getByTestId('add-article-selection-btn')).toHaveText('Add selected (1)');
  await page.getByTestId('summary-sentence-0').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('add-article-selection-btn')).toHaveText('Add selected (2)');

  // Test Clear selection button
  await page.getByTestId('clear-article-selection-btn').click();
  await expect(page.getByTestId('add-article-selection-btn')).toBeDisabled();

  // Re-select 2 sentences & test drag-selection check + screenshot + add
  await page.getByTestId('summary-sentence-1').click();
  await page.getByTestId('summary-sentence-3').click();
  await expect(page.getByTestId('add-article-selection-btn')).toHaveText('Add selected (2)');
  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: 'test-results/search-article-desktop.png' });
  }
  await page.getByTestId('add-article-selection-btn').click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // Verify Create slides also opens Search & ArticleSummaryView
  await page.goto('/slides/');
  await page.getByTestId('maker-search-btn').click();
  await expect(page.getByTestId('search-panel')).toBeVisible();

  expect(errors).toEqual([]);
});
