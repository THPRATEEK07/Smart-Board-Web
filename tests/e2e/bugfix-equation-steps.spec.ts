import { expect, test } from '@playwright/test';

test('Bug 1 fix: Equation Add with steps shows heading, formula, values, all steps, and answer without clipping', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Verified on desktop');

  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/board/');
  await page.getByRole('button', { name: 'Maths', exact: true }).click();
  await page.getByRole('tab', { name: 'Equation' }).click();
  await page.getByTestId('formula-option-linear-equation').click();
  await page.getByTestId('formula-example-btn').click();
  await expect(page.getByTestId('formula-result')).toContainText('x = 4');
  await page.getByTestId('formula-add-with-steps-btn').click();

  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await page.screenshot({ path: 'test-results/bug1-equation-steps-board.png' });

  // Poll IndexedDB until the debounced autosave finishes writing the worked text
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          return new Promise<{ text: string; height: number; width: number } | null>((resolve) => {
            const req = indexedDB.open('universal-smartboard');
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction('slides', 'readonly');
              const store = tx.objectStore('slides');
              const all = store.getAll();
              all.onsuccess = () => {
                for (const slide of all.result) {
                  for (const el of slide.elements ?? []) {
                    if (el.type === 'text' && el.text.includes('Linear equation')) {
                      resolve({ text: el.text, height: el.height, width: el.width });
                      return;
                    }
                  }
                }
                resolve(null);
              };
            };
            req.onerror = () => resolve(null);
          });
        }),
      { timeout: 6000 },
    )
    .not.toBeNull();

  const stored = await page.evaluate(async () => {
    return new Promise<{ text: string; height: number; width: number } | null>((resolve) => {
      const req = indexedDB.open('universal-smartboard');
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('slides', 'readonly');
        const store = tx.objectStore('slides');
        const all = store.getAll();
        all.onsuccess = () => {
          for (const slide of all.result) {
            for (const el of slide.elements ?? []) {
              if (el.type === 'text' && el.text.includes('Linear equation')) {
                resolve({ text: el.text, height: el.height, width: el.width });
                return;
              }
            }
          }
          resolve(null);
        };
      };
      req.onerror = () => resolve(null);
    });
  });

  expect(stored).not.toBeNull();
  expect(stored?.text).toContain('Linear equation');
  expect(stored?.text).toContain('Formula:');
  expect(stored?.text).toContain('Values:');
  expect(stored?.text).toContain('1.');
  expect(stored?.text).toContain('Answer: x = 4');
  expect(stored?.height ?? 0).toBeGreaterThan(220);

  await page.reload();
  await expect(page.getByTestId('board-stage-container')).toBeVisible();
  await page.screenshot({ path: 'test-results/bug1-equation-steps-reloaded.png' });

  expect(errors).toEqual([]);
});
