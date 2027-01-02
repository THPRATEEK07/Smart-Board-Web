import { describe, expect, it } from 'vitest';
import {
  createBlankSlide,
  parseProjectDocument,
  createDefaultProject,
  type Stroke,
} from '../model';
import { clampScale, screenToSlide, slideToScreen } from './coordinates';
import {
  getCachedStrokeOutline,
  getStrokeCacheStats,
  getToolOutlineParams,
  resetStrokeCacheStats,
} from './strokeGeometry';
import {
  getFastElementBounds,
  getVisibleElements,
  getVisibleWorldRect,
} from './viewportCulling';
import {
  getEffectiveShapeMetrics,
  getEffectiveStrokeWidth,
  getEffectiveTextSize,
} from './zoomSizing';
import { createCenteredShape } from '../../features/shapes/shapeDefaults';

function makeStroke(id: string, x: number, y: number, width = 4): Stroke {
  return {
    id,
    type: 'stroke',
    tool: 'pen',
    color: '#1B2028',
    width,
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    points: Array.from({ length: 12 }, (_, k) => ({
      x: x + k * 5,
      y: y + Math.sin(k * 0.6) * 10,
      pressure: 0.5,
    })),
  };
}

describe('Big canvas performance caches, zoom math, and zoom-aware sizing', () => {
  it('caches stroke outlines by points array identity so pan/zoom never recomputes them', () => {
    resetStrokeCacheStats();
    const stroke = makeStroke('s1', 100, 100, 4);
    const opts = { simulatePressure: true, last: true, tool: 'pen' as const };

    const first = getCachedStrokeOutline(stroke.points, stroke.width, opts);
    const second = getCachedStrokeOutline(stroke.points, stroke.width, opts);
    const stats = getStrokeCacheStats();

    expect(second).toBe(first);
    expect(stats.misses).toBe(1);
    expect(stats.hits).toBe(1);
  });

  it('culls 5,000 items via spatial index quickly and preserves exact layer order', () => {
    const elements: Stroke[] = Array.from({ length: 5000 }, (_, i) =>
      makeStroke(`s-${i}`, (i % 100) * 180, Math.floor(i / 100) * 180),
    );
    const view = getVisibleWorldRect(1440, 900, 1, -2000, -1000, 100);

    // Warm index build + measure repeated pan query speed
    const first = getVisibleElements(elements, view);
    const t0 = performance.now();
    for (let i = 0; i < 20; i += 1) {
      const shifted = getVisibleWorldRect(1440, 900, 1, -2000 - i * 40, -1000 - i * 20, 100);
      getVisibleElements(elements, shifted);
    }
    const elapsedMs = performance.now() - t0;

    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThan(150);
    expect(elapsedMs).toBeLessThan(50);

    // Verify exact ascending layer order matches original array indices
    const indices = first.map((el) => Number(el.id.slice(2)));
    for (let i = 1; i < indices.length; i += 1) {
      expect(indices[i]).toBeGreaterThan(indices[i - 1] ?? -1);
    }

    // Bounds are cached per immutable element reference
    const sampleEl = elements[0];
    expect(sampleEl).toBeDefined();
    if (sampleEl) {
      expect(getFastElementBounds(sampleEl)).toBe(getFastElementBounds(sampleEl));
    }
  });

  it('keeps pointer-anchored zoom and GPU CSS gesture transform mathematically exact', () => {
    let vp = { scale: 1, offsetX: 120, offsetY: 80 };
    const anchor = { x: 640, y: 420 };
    const initialWorld = screenToSlide(anchor, vp);
    const base = { ...vp };

    for (const factor of [1.1, 1.1, 0.8, 1 / 1.1, 4.0, 0.1]) {
      const nextScale = clampScale(vp.scale * factor);
      const wx = (anchor.x - vp.offsetX) / vp.scale;
      const wy = (anchor.y - vp.offsetY) / vp.scale;
      vp = {
        scale: nextScale,
        offsetX: anchor.x - wx * nextScale,
        offsetY: anchor.y - wy * nextScale,
      };
      const afterWorld = screenToSlide(anchor, vp);
      expect(Math.abs(afterWorld.x - initialWorld.x)).toBeLessThan(1e-6);
      expect(Math.abs(afterWorld.y - initialWorld.y)).toBeLessThan(1e-6);

      // Verify GPU CSS transform `translate3d(tx, ty, 0) scale(ratio)` matches exact screen coords
      const ratio = vp.scale / base.scale;
      const tx = vp.offsetX - base.offsetX * ratio;
      const ty = vp.offsetY - base.offsetY * ratio;
      const testWorld = { x: -350, y: 780 };
      const baseScreen = slideToScreen(testWorld, base);
      const transformedX = baseScreen.x * ratio + tx;
      const transformedY = baseScreen.y * ratio + ty;
      const expectedScreen = slideToScreen(testWorld, vp);
      expect(Math.abs(transformedX - expectedScreen.x)).toBeLessThan(1e-6);
      expect(Math.abs(transformedY - expectedScreen.y)).toBeLessThan(1e-6);
    }
  });

  it('scales new pen, text, and shapes on Big canvas so screen size stays identical at 10%/100%/400%', () => {
    const scales = [0.1, 1.0, 4.0];
    for (const s of scales) {
      // Pen width on screen = canvasWidth * scale === chosen thickness (5)
      const cw = getEffectiveStrokeWidth(5, s, true);
      expect(cw * s).toBeCloseTo(5, 3);

      // Text size on screen = canvasFontSize * scale === chosen size (32)
      const fs = getEffectiveTextSize(32, s, true);
      expect(fs * s).toBeCloseTo(32, 0);

      // Shapes appear the same size on screen at any zoom
      const shape = getEffectiveShapeMetrics(340, 220, 4, s, true);
      expect(shape.width * s).toBeCloseTo(340, 1);
      expect(shape.height * s).toBeCloseTo(220, 1);
      expect(shape.strokeWidth * s).toBeCloseTo(4, 1);
    }

    // Fine zoomed-in stroke below 1 canvas unit is NOT inflated to 1.5
    expect(getToolOutlineParams('pen', 0.5).size).toBeCloseTo(0.5, 4);
    // Page board min stroke width (1) still keeps >= 1.5 visibility guard
    expect(getToolOutlineParams('pen', 1).size).toBeGreaterThanOrEqual(1.5);

    // Extreme Big canvas elements (60px pen or 96px text at 10% zoom) pass schema validation
    const doc = createDefaultProject('Zoomed canvas', 'canvas');
    const firstSlide = doc.slides[0];
    expect(firstSlide).toBeDefined();
    firstSlide?.elements.push(
      makeStroke('big-stroke', 0, 0, getEffectiveStrokeWidth(60, 0.1, true)),
      {
        id: 'big-text',
        type: 'text',
        text: 'Hello',
        x: -2000,
        y: -1000,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        width: 4200,
        height: 1600,
        fontSize: getEffectiveTextSize(96, 0.1, true),
        color: '#1B2028',
      },
    );
    expect(parseProjectDocument(doc).ok).toBe(true);
  });

  it('keeps Page boards completely unaffected by zoom-aware sizing and clamping', () => {
    const slide = createBlankSlide();
    expect(getEffectiveStrokeWidth(5, 0.1, false)).toBe(5);
    expect(getEffectiveStrokeWidth(5, 4.0, false)).toBe(5);
    expect(getEffectiveTextSize(32, 0.1, false)).toBe(32);
    expect(getEffectiveTextSize(32, 4.0, false)).toBe(32);

    const pageShape = createCenteredShape(
      'rectangle',
      slide,
      { scale: 0.2, offsetX: -500, offsetY: -300, containerWidth: 1440, containerHeight: 900 },
      '#1D5CD7',
      4,
      undefined,
      false,
    );
    expect(pageShape.width).toBe(340);
    expect(pageShape.height).toBe(220);
    expect(pageShape.strokeWidth).toBe(4);
    expect(pageShape.x).toBeGreaterThanOrEqual(24);
    expect(pageShape.y).toBeGreaterThanOrEqual(24);

    // Big canvas places the shape un-clamped at the visible centre with zoom-compensated size
    const canvasShape = createCenteredShape(
      'rectangle',
      slide,
      { scale: 0.5, offsetX: 1500, offsetY: 1000, containerWidth: 1440, containerHeight: 900 },
      '#1D5CD7',
      4,
      undefined,
      true,
    );
    expect(canvasShape.width).toBeCloseTo(680, 1);
    expect(canvasShape.height).toBeCloseTo(440, 1);
    expect(canvasShape.strokeWidth).toBeCloseTo(8, 1);
    expect(canvasShape.x).toBeLessThan(0);
    expect(canvasShape.y).toBeLessThan(0);
  });
});
