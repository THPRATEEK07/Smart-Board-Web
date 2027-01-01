import { describe, expect, it } from 'vitest';
import {
  computeLegendLayout,
  fitRangeToPoints,
  formatMathPowers,
  formatPointLabel,
  placePointLabel,
  rectOverlapArea,
  type BoxRect,
  type GraphPointEntry,
} from './graphRenderer';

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

  it('converts caret powers to proper Unicode superscripts for legend labels', () => {
    expect(formatMathPowers('x^2 - 2')).toBe('x² − 2');
    expect(formatMathPowers('x^3 + 2*x^10')).toBe('x³ + 2·x¹⁰');
    expect(formatMathPowers('x^(-2) + 1')).toBe('x⁻² + 1');
  });

  it('wraps 4 equations cleanly in legend layout without truncating any text', () => {
    const items = [
      { label: 'y = x² − 2', color: '#1D5CD7' },
      { label: 'y = x + 1', color: '#C62828' },
      { label: 'y = sin(x) + cos(x) + 0.5', color: '#1E7A46' },
      { label: 'y = 0.25·x³ − 2·x + 1', color: '#D96B00' },
    ];
    const layout = computeLegendLayout(
      items,
      260,
      (s) => s.length * 8,
      18,
      18,
      14,
      6,
    );
    expect(layout.placements).toHaveLength(4);
    expect(layout.totalHeight).toBeGreaterThan(18);
    for (let i = 0; i < items.length; i += 1) {
      expect(layout.placements[i]?.lines.join(' ')).toBe(items[i]?.label);
    }
  });

  it('places labels for four corner points and close clusters without overlap inside bounds', () => {
    const bounds: BoxRect = { x: 8, y: 8, w: 624, h: 380 };
    const obstacles: BoxRect[] = [];
    const testDots = [
      // All four corners
      [50, 34],
      [590, 34],
      [50, 360],
      [590, 360],
      // Close cluster around (4, 5)
      [420, 120],
      [430, 126],
      [436, 118],
    ] as const;

    const placed: BoxRect[] = [];
    for (const [dx, dy] of testDots) {
      obstacles.push({ x: dx - 7, y: dy - 7, w: 14, h: 14 });
    }
    for (const [dx, dy] of testDots) {
      const box = placePointLabel(dx, dy, 84, 22, bounds, obstacles);
      // Strictly inside bounds
      expect(box.x).toBeGreaterThanOrEqual(bounds.x);
      expect(box.y).toBeGreaterThanOrEqual(bounds.y);
      expect(box.x + box.w).toBeLessThanOrEqual(bounds.x + bounds.w);
      expect(box.y + box.h).toBeLessThanOrEqual(bounds.y + bounds.h);
      // Zero overlap with previously placed labels
      for (const prev of placed) {
        expect(rectOverlapArea(box, prev)).toBe(0);
      }
      placed.push(box);
      obstacles.push(box);
    }
  });
});
