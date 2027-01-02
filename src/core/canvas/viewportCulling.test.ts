import { describe, expect, it } from 'vitest';
import { createDefaultProject, parseProjectDocument, type Stroke } from '../model';
import {
  computeAllElementsBounds,
  getVisibleElements,
  getVisibleWorldRect,
} from './viewportCulling';

describe('Big canvas viewport culling (5,000 items) & backwards compatibility', () => {
  it('opens legacy boards without boardType unchanged as Page boards', () => {
    const doc = createDefaultProject('Legacy board');
    delete doc.project.boardType;
    const parsed = parseProjectDocument(doc);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.project.boardType ?? 'pages').toBe('pages');
  });

  it('validates and preserves boardType: canvas', () => {
    const doc = createDefaultProject('Mind map', 'canvas');
    const parsed = parseProjectDocument(doc);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.project.boardType).toBe('canvas');
  });

  it('culls 5,000 items quickly so only on-screen elements are drawn', () => {
    // Spread 5,000 strokes across a 20,000 × 20,000 world grid
    const elements: Stroke[] = Array.from({ length: 5000 }, (_, i) => {
      const col = i % 100;
      const row = Math.floor(i / 100);
      const bx = col * 200;
      const by = row * 200;
      return {
        id: `s-${i}`,
        type: 'stroke',
        tool: 'pen',
        color: '#1B2028',
        width: 4,
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        points: [
          { x: bx, y: by, pressure: 0.5 },
          { x: bx + 60, y: by + 20, pressure: 0.5 },
        ],
      };
    });

    const view = getVisibleWorldRect(1280, 720, 1, 0, 0, 100);
    const start = performance.now();
    const visible = getVisibleElements(elements, view);
    const elapsedMs = performance.now() - start;

    expect(visible.length).toBeGreaterThan(0);
    expect(visible.length).toBeLessThan(120); // ~40 visible out of 5,000!
    expect(elapsedMs).toBeLessThan(100);

    const allBounds = computeAllElementsBounds(elements);
    expect(allBounds).not.toBeNull();
    expect(allBounds && allBounds.width).toBeGreaterThan(19000);
  });
});
