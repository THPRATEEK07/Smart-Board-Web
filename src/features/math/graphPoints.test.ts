import { describe, expect, it } from 'vitest';
import { fitRangeToPoints, formatPointLabel, type GraphPointEntry } from './graphRenderer';

describe('Graph point plotting helpers', () => {
  it('expands graph range so negative, decimal, and far points stay visible', () => {
    const base = { xMin: -6, xMax: 6, yMin: -6, yMax: 6 };
    const pts: GraphPointEntry[] = [
      { id: '1', x: -10, y: 12, rawX: '-10', rawY: '12', label: 'A', color: '#1D5CD7' },
      { id: '2', x: 0.5, y: -8.5, rawX: '1/2', rawY: '-8.5', label: 'B', color: '#C62828' },
    ];
    const fitted = fitRangeToPoints(base, pts);
    expect(fitted.xMin).toBeLessThan(-10);
    expect(fitted.xMax).toBeGreaterThanOrEqual(6);
    expect(fitted.yMax).toBeGreaterThan(12);
    expect(fitted.yMin).toBeLessThan(-8.5);
  });

  it('keeps base range unchanged when no points exist', () => {
    const base = { xMin: -6, xMax: 6, yMin: -6, yMax: 6 };
    expect(fitRangeToPoints(base, [])).toEqual(base);
  });

  it('formats point labels cleanly with fractions and optional names', () => {
    expect(
      formatPointLabel(
        { label: 'A', x: 0.5, y: -2, rawX: '1/2', rawY: '-2' },
        true,
      ),
    ).toBe('A (1/2, -2)');
    expect(
      formatPointLabel(
        { label: 'A', x: 0.5, y: -2, rawX: '1/2', rawY: '-2' },
        false,
      ),
    ).toBe('A');
    expect(
      formatPointLabel(
        { label: '', x: -3.25, y: 4, rawX: '-3.25', rawY: '4' },
        true,
      ),
    ).toBe('(-3.25, 4)');
  });
});
