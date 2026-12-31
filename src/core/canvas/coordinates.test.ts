import { describe, expect, it } from 'vitest';
import { STROKE_SIMPLIFICATION_TOLERANCE, type StrokePoint } from '../model/types';
import {
  MAX_VIEWPORT_SCALE,
  MIN_VIEWPORT_SCALE,
  clampScale,
  computeFitViewport,
  screenToSlide,
  simplifyStrokePoints,
  slideToScreen,
} from './coordinates';

describe('coordinates and stroke simplification', () => {
  it('round-trips screenToSlide and slideToScreen accurately', () => {
    const viewport = { scale: 1.5, offsetX: 120, offsetY: -40 };
    const screen = { x: 480, y: 310 };
    const slide = screenToSlide(screen, viewport);
    const back = slideToScreen(slide, viewport);

    expect(back.x).toBeCloseTo(screen.x, 6);
    expect(back.y).toBeCloseTo(screen.y, 6);
  });

  it('clamps zoom scale within safe bounds', () => {
    expect(clampScale(0.01)).toBe(MIN_VIEWPORT_SCALE);
    expect(clampScale(20)).toBe(MAX_VIEWPORT_SCALE);
    expect(clampScale(1.25)).toBe(1.25);
  });

  it('fits a 1920x1080 slide inside desktop, tablet, and phone containers', () => {
    for (const [w, h] of [
      [1440, 900],
      [820, 1180],
      [390, 844],
    ] as const) {
      const vp = computeFitViewport(w, h, 1920, 1080, 24);
      const topLeft = slideToScreen({ x: 0, y: 0 }, vp);
      const bottomRight = slideToScreen({ x: 1920, y: 1080 }, vp);

      expect(topLeft.x).toBeGreaterThanOrEqual(23.5);
      expect(topLeft.y).toBeGreaterThanOrEqual(23.5);
      expect(bottomRight.x).toBeLessThanOrEqual(w - 23.5);
      expect(bottomRight.y).toBeLessThanOrEqual(h - 23.5);
    }
  });

  it('lightly simplifies collinear points while preserving endpoints and pressure', () => {
    const points: StrokePoint[] = [
      { x: 0, y: 0, pressure: 0.2 },
      { x: 50, y: 0.1, pressure: 0.4 },
      { x: 100, y: 0.2, pressure: 0.6 },
      { x: 150, y: 0, pressure: 0.8 },
    ];
    const simplified = simplifyStrokePoints(points, STROKE_SIMPLIFICATION_TOLERANCE);
    expect(simplified).toHaveLength(2);
    expect(simplified[0]).toEqual(points[0]);
    expect(simplified[1]).toEqual(points[3]);
  });

  it('preserves sharp corners and their pressure data', () => {
    const corner: StrokePoint = { x: 50, y: 40, pressure: 0.9, tiltX: 5 };
    const points: StrokePoint[] = [
      { x: 0, y: 0, pressure: 0.3 },
      corner,
      { x: 100, y: 0, pressure: 0.4 },
    ];
    const simplified = simplifyStrokePoints(points, STROKE_SIMPLIFICATION_TOLERANCE);
    expect(simplified).toHaveLength(3);
    expect(simplified[1]).toEqual(corner);
  });
});
