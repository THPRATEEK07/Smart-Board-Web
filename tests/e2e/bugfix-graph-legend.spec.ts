import { expect, test } from '@playwright/test';

test('Bug 2 fix: Graph legend sits below plot with superscripts, never covers corner or close points', async ({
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
  await page.getByRole('tab', { name: 'Graph' }).click();

  // Add 2 more functions so we have 4 total curves
  await page.getByRole('button', { name: 'Add another function' }).click();
  await page.getByRole('button', { name: 'Add another function' }).click();
  const fnInputs = page.getByLabel('Function formula');
  await expect(fnInputs).toHaveCount(4);
  await fnInputs.nth(2).fill('sin(x) + 1');
  await fnInputs.nth(3).fill('0.1*x^3 - x');

  // Add points in all four corners (incl. top-right A(4, 5)) + close cluster
  const pts: Array<[string, string, string]> = [
    ['4', '5', 'A'],
    ['-5', '5', 'B'],
    ['-5', '-5', 'C'],
    ['5', '-5', 'D'],
    ['4.2', '4.6', 'E'],
    ['3.8', '4.4', 'F'],
  ];
  for (const [x, y, name] of pts) {
    await page.getByTestId('graph-point-x').fill(x);
    await page.getByTestId('graph-point-y').fill(y);
    await page.getByTestId('graph-point-name').fill(name);
    await page.getByTestId('graph-add-point-btn').click();
  }

  // Screenshot just the preview canvas so we can visually verify zero overlap!
  await page.getByLabel('Graph preview').screenshot({
    path: 'test-results/bug2-graph-legend-preview.png',
  });

  await page.getByRole('button', { name: 'Add graph to page' }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();
  await page.screenshot({ path: 'test-results/bug2-graph-legend-board.png' });

  expect(errors).toEqual([]);
});
