import { describe, expect, it } from 'vitest';
import type { Stroke } from '../../core/model';
import { cloneElementsWithOffset } from './clipboardStore';
import {
  boxesIntersect,
  doesElementIntersectLasso,
  getElementBounds,
  getSelectionBounds,
  hitTestElement,
  moveElement,
  rotateElementAroundCenter,
  scaleElementAroundAnchor,
} from './selectionGeometry';

const baseStroke: Stroke = {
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
  ],
};

describe('selection geometry and clipboard', () => {
  it('computes accurate bounding boxes and hit tests including moved strokes', () => {
    const b = getElementBounds(baseStroke);
    expect(b.x).toBeLessThan(100);
    expect(b.x + b.width).toBeGreaterThan(200);
    expect(hitTestElement(baseStroke, { x: 150, y: 105 })).toBe(true);
    expect(hitTestElement(baseStroke, { x: 500, y: 500 })).toBe(false);

    const moved = moveElement(baseStroke, 300, 200);
    expect(hitTestElement(moved, { x: 450, y: 300 })).toBe(true);
    expect(hitTestElement(moved, { x: 150, y: 100 })).toBe(false);
  });

  it('supports box intersection and lasso polygon selection', () => {
    const b = getElementBounds(baseStroke);
    expect(boxesIntersect(b, { x: 140, y: 80, width: 40, height: 40 })).toBe(true);
    expect(boxesIntersect(b, { x: 500, y: 500, width: 50, height: 50 })).toBe(false);

    const lasso = [
      { x: 80, y: 60 },
      { x: 220, y: 60 },
      { x: 220, y: 150 },
      { x: 80, y: 150 },
    ];
    expect(doesElementIntersectLasso(baseStroke, lasso)).toBe(true);
  });

  it('scales around opposite corner and rotates around shared centre', () => {
    const anchor = { x: 100, y: 100 };
    const scaled = scaleElementAroundAnchor(baseStroke, anchor, 2);
    expect(scaled.scaleX).toBe(2);
    expect(scaled.scaleY).toBe(2);

    const box = getSelectionBounds([baseStroke]);
    expect(box).not.toBeNull();
    if (!box) return;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const rotated = rotateElementAroundCenter(baseStroke, center, 90);
    expect(rotated.rotation).toBe(90);
  });

  it('clones copied elements with fresh IDs and visible offset', () => {
    const copies = cloneElementsWithOffset([baseStroke]);
    expect(copies).toHaveLength(1);
    expect(copies[0]?.id).not.toBe(baseStroke.id);
    expect(copies[0]?.x).toBe(baseStroke.x + 32);
    expect(copies[0]?.y).toBe(baseStroke.y + 32);
  });
});
