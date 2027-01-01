import { expect, test } from '@playwright/test';

test('Phase 6: calculator (DEG/RAD), multi-function graph, and KaTeX equation', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Maths tools flow verified on desktop');

  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/board/');

  // 1. Calculator: sin(30) in DEG = 0.5, add to page
  await page.getByRole('button', { name: 'Maths', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Maths tools' })).toBeVisible();
  await page.getByTestId('calc-input').fill('sin(30) + 2');
  await page.getByRole('button', { name: '=', exact: true }).click();
  await expect(page.getByTestId('calc-result')).toContainText('2.5');
  await page.getByRole('button', { name: 'Add result to page' }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // 2. Graph tab: plot points (incl. negative & fraction), join/close shape, auto-fit, and add to page
  await page.getByRole('button', { name: 'Maths', exact: true }).click();
  await page.getByRole('tab', { name: 'Graph' }).click();
  await expect(page.getByLabel('Graph preview')).toBeVisible();
  await page.getByTestId('graph-point-x').fill('-3');
  await page.getByTestId('graph-point-y').fill('4');
  await page.getByTestId('graph-point-name').fill('A');
  await page.getByTestId('graph-add-point-btn').click();

  await page.getByTestId('graph-point-x').fill('1/2');
  await page.getByTestId('graph-point-y').fill('9');
  await page.getByTestId('graph-point-name').fill('B');
  await page.getByTestId('graph-add-point-btn').click();

  await page.getByTestId('graph-point-x').fill('4');
  await page.getByTestId('graph-point-y').fill('2.5');
  await page.getByTestId('graph-point-name').fill('C');
  await page.getByTestId('graph-add-point-btn').click();

  await expect(page.getByTestId('graph-points-list')).toContainText('A (-3, 4)');
  await expect(page.getByTestId('graph-points-list')).toContainText('B (1/2, 9)');
  await page.getByLabel('Close into a shape').check();
  await page.screenshot({ path: 'test-results/p6-graph-dialog.png' });
  await page.getByRole('button', { name: 'Add graph to page' }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // 3. Equation tab: search, Try an example (quadratic), Sine rule ambiguous case, and Add with steps
  await page.getByRole('button', { name: 'Maths', exact: true }).click();
  await page.getByRole('tab', { name: 'Equation' }).click();
  await expect(page.getByTestId('equation-preview').locator('.katex')).toBeVisible();
  await page.getByTestId('formula-example-btn').click();
  await expect(page.getByTestId('formula-result')).toContainText('x = 3 or x = 2');
  await page.screenshot({ path: 'test-results/p6-equation-dialog.png' });

  await page.getByTestId('formula-search').fill('sine rule');
  await page.getByTestId('formula-option-sine-rule').click();
  await page.getByTestId('formula-example-btn').click();
  await expect(page.getByTestId('formula-result')).toContainText('45.58°');
  await expect(page.getByTestId('formula-result')).toContainText('134.42°');
  await page.getByRole('button', { name: 'Add with steps' }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  // 4. Advanced LaTeX editor remains tucked away and still works
  await page.getByRole('button', { name: 'Maths', exact: true }).click();
  await page.getByRole('tab', { name: 'Equation' }).click();
  await page.getByRole('button', { name: 'Write my own equation (advanced)' }).click();
  await expect(page.getByTestId('equation-input')).toBeVisible();
  await page.getByRole('button', { name: 'Add equation to page' }).click();
  await expect(page.getByTestId('selection-menu')).toBeVisible();

  expect(errors).toEqual([]);
});
