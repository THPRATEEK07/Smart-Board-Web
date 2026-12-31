import { describe, expect, it } from 'vitest';
import { STROKE_SIMPLIFICATION_TOLERANCE, type Stroke, type StrokePoint } from '../model';
import {
  doesStrokeHitPoint,
  flattenOutline,
  getStrokeOutline,
  getToolOutlineParams,
  outlineToSvgPath,
  simplifyForFreehand,
  splitStrokeByEraser,
} from './strokeGeometry';

const sampleStroke: Stroke = {
  id: 's1',
  type: 'stroke',
  tool: 'pen',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  color: '#1B2028',
  width: 12,
  points: [
    { x: 100, y: 100, pressure: 0.5 },
    { x: 200, y: 100, pressure: 0.5 },
    { x: 300, y: 200, pressure: 0.5 },
  ],
};

function midThickness(outline: readonly number[][], minX: number, maxX: number): number {
  const ys = outline
    .filter((pt) => pt[0] !== undefined && pt[0] >= minX && pt[0] <= maxX)
    .map((pt) => pt[1] ?? 0);
  if (ys.length < 2) return 0;
  return Math.max(...ys) - Math.min(...ys);
}

describe('strokeGeometry', () => {
  it('builds a non-empty outline and SVG path for multi-point strokes and dots', () => {
    const outline = getStrokeOutline(sampleStroke.points, sampleStroke.width);
    expect(outline.length).toBeGreaterThan(4);

    const flat = flattenOutline(outline);
    expect(flat.length).toBe(outline.length * 2);

    const svgPath = outlineToSvgPath(outline);
    expect(svgPath.startsWith('M ')).toBe(true);
    expect(svgPath.endsWith('Z')).toBe(true);

    const dotOutline = getStrokeOutline([{ x: 50, y: 50, pressure: 0.5 }], 12);
    expect(dotOutline.length).toBeGreaterThan(4);
  });

  it('keeps live and committed stroke thickness identical on smooth curves', () => {
    const raw: StrokePoint[] = [];
    for (let i = 0; i <= 40; i += 1) {
      raw.push({
        x: 100 + i * 5,
        y: 200 + Math.sin(i * 0.15) * 4,
        pressure: 0.5,
      });
    }
    const committed = simplifyForFreehand(raw, STROKE_SIMPLIFICATION_TOLERANCE);
    const liveOutline = getStrokeOutline(raw, 12, {
      simulatePressure: true,
      last: true,
    });
    const commitOutline = getStrokeOutline(committed, 12, {
      simulatePressure: true,
      last: true,
    });

    const liveW = midThickness(liveOutline, 180, 220);
    const commitW = midThickness(commitOutline, 180, 220);
    expect(committed.length).toBe(raw.length);
    expect(Math.abs(liveW - commitW)).toBeLessThan(0.01);
  });

  it('removes duplicate micro-jitter while preserving pressure changes', () => {
    const pts: StrokePoint[] = [
      { x: 10, y: 10, pressure: 0.5 },
      { x: 10.2, y: 10.1, pressure: 0.5 }, // jitter -> dropped
      { x: 10.2, y: 10.1, pressure: 0.8 }, // pressure change -> kept
      { x: 20, y: 10, pressure: 0.8 },
    ];
    const kept = simplifyForFreehand(pts, STROKE_SIMPLIFICATION_TOLERANCE);
    expect(kept).toHaveLength(3);
    expect(kept[1]?.pressure).toBe(0.8);
  });

  it('detects hits accurately for whole-stroke erasing', () => {
    expect(doesStrokeHitPoint(sampleStroke, { x: 150, y: 104 })).toBe(true);
    expect(doesStrokeHitPoint(sampleStroke, { x: 250, y: 150 })).toBe(true);
    expect(doesStrokeHitPoint(sampleStroke, { x: 500, y: 500 })).toBe(false);
  });

  it('uses distinct outline params for pen, pencil, marker, and highlighter', () => {
    const pen = getToolOutlineParams('pen', 12);
    const pencil = getToolOutlineParams('pencil', 12);
    const marker = getToolOutlineParams('marker', 12);
    const hi = getToolOutlineParams('highlighter', 12);
    expect(pencil.size).toBeLessThan(pen.size);
    expect(marker.size).toBeGreaterThan(pen.size);
    expect(hi.size).toBeGreaterThan(marker.size);
    expect(hi.cap).toBe(false);
  });

  it('splits a stroke into pieces with the partial eraser while keeping pressure', () => {
    const longStroke: Stroke = {
      ...sampleStroke,
      points: [
        { x: 0, y: 0, pressure: 0.3 },
        { x: 20, y: 0, pressure: 0.4 },
        { x: 40, y: 0, pressure: 0.6 },
        { x: 60, y: 0, pressure: 0.8 },
        { x: 80, y: 0, pressure: 0.7 },
        { x: 100, y: 0, pressure: 0.5 },
        { x: 120, y: 0, pressure: 0.4 },
      ],
    };
    expect(splitStrokeByEraser(longStroke, { x: 60, y: 200 }, 20)).toBeNull();

    const pieces = splitStrokeByEraser(longStroke, { x: 60, y: 0 }, 15);
    expect(pieces).not.toBeNull();
    expect(pieces).toHaveLength(2);
    expect(pieces?.[0]?.points[0]?.pressure).toBe(0.3);
    expect(pieces?.[1]?.points[pieces[1].points.length - 1]?.pressure).toBe(0.4);
  });
});
