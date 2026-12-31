import { describe, expect, it } from 'vitest';
import type { Stroke } from '../model';
import {
  doesStrokeHitPoint,
  flattenOutline,
  getStrokeOutline,
  outlineToSvgPath,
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

  it('detects hits accurately for whole-stroke erasing', () => {
    expect(doesStrokeHitPoint(sampleStroke, { x: 150, y: 104 })).toBe(true);
    expect(doesStrokeHitPoint(sampleStroke, { x: 250, y: 150 })).toBe(true);
    expect(doesStrokeHitPoint(sampleStroke, { x: 500, y: 500 })).toBe(false);
  });
});
