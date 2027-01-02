import getStroke from 'perfect-freehand';
import {
  STROKE_SIMPLIFICATION_TOLERANCE,
  type Stroke,
  type StrokePoint,
  type StrokeTool,
} from '../model/types';
import { createId } from '../../shared/utils/id';
import type { Point2D } from './coordinates';

export function getToolOutlineParams(tool: StrokeTool, width: number) {
  // Keep very thin Page board strokes (1–2.5 slide units) smooth and visible.
  // Big canvas zoomed-in strokes saved below 1 canvas unit preserve their exact
  // scaled width so they match the thickness chosen on screen.
  const isZoomedCanvasThin = width < 1;
  const fineGuard = width <= 2.5 ? 0.12 : undefined;
  switch (tool) {
    case 'pencil':
      return {
        size: isZoomedCanvasThin ? Math.max(0.2, width * 0.78) : Math.max(1.5, width * 0.78),
        thinning: fineGuard ?? 0.25,
        smoothing: 0.45,
        streamline: 0.48,
        cap: true,
      };
    case 'marker':
      return {
        size: isZoomedCanvasThin ? Math.max(0.25, width * 1.35) : Math.max(2, width * 1.35),
        thinning: fineGuard ?? 0.12,
        smoothing: 0.6,
        streamline: 0.55,
        cap: true,
      };
    case 'highlighter':
      return {
        size: isZoomedCanvasThin ? Math.max(0.5, width * 2.4) : Math.max(4, width * 2.4),
        thinning: 0,
        smoothing: 0.65,
        streamline: 0.6,
        cap: false,
      };
    case 'pen':
    default:
      return {
        size: isZoomedCanvasThin ? Math.max(0.2, width) : Math.max(1.5, width),
        thinning: fineGuard ?? 0.45,
        smoothing: width <= 2.5 ? 0.6 : 0.5,
        streamline: 0.52,
        cap: true,
      };
  }
}

interface CachedOutlineEntry {
  outline: number[][];
  path2d: Path2D | null;
}

// WeakMap keyed by the immutable stroke.points array so removed strokes are GC'd
// automatically and edits (which produce new arrays via Immer) never read stale paths.
const strokeOutlineCache = new WeakMap<
  readonly StrokePoint[],
  Map<string, CachedOutlineEntry>
>();

let cacheHitsForTests = 0;
let cacheMissesForTests = 0;

export function getStrokeCacheStats(): { hits: number; misses: number } {
  return { hits: cacheHitsForTests, misses: cacheMissesForTests };
}

export function resetStrokeCacheStats(): void {
  cacheHitsForTests = 0;
  cacheMissesForTests = 0;
}

function buildPath2DFromOutline(outline: readonly number[][]): Path2D | null {
  if (typeof Path2D === 'undefined' || outline.length < 2) return null;
  const path = new Path2D();
  traceSmoothOutline(path, outline);
  return path;
}

function getOrCreateCachedEntry(
  points: readonly StrokePoint[],
  width: number,
  options?: { simulatePressure?: boolean; last?: boolean; tool?: StrokeTool },
): CachedOutlineEntry {
  const tool = options?.tool ?? 'pen';
  const sim = options?.simulatePressure ?? false;
  const last = options?.last ?? true;
  const key = `${tool}|${width}|${sim ? 1 : 0}|${last ? 1 : 0}`;

  let byKey = strokeOutlineCache.get(points);
  if (!byKey) {
    byKey = new Map();
    strokeOutlineCache.set(points, byKey);
  }
  const existing = byKey.get(key);
  if (existing) {
    cacheHitsForTests += 1;
    return existing;
  }
  cacheMissesForTests += 1;
  const outline = getStrokeOutline(points, width, options);
  const entry: CachedOutlineEntry = {
    outline,
    path2d: buildPath2DFromOutline(outline),
  };
  byKey.set(key, entry);
  return entry;
}

/**
 * Returns a cached perfect-freehand outline keyed by the stroke's points array
 * reference and rendering parameters. Avoids recalculating outlines on pan/zoom.
 */
export function getCachedStrokeOutline(
  points: readonly StrokePoint[],
  width: number,
  options?: { simulatePressure?: boolean; last?: boolean; tool?: StrokeTool },
): number[][] {
  return getOrCreateCachedEntry(points, width, options).outline;
}

/**
 * Returns a cached native Path2D (or null in environments without Path2D) for
 * ultra-fast direct Canvas 2D stroke rendering on Big canvas boards.
 */
export function getCachedStrokePath2D(
  points: readonly StrokePoint[],
  width: number,
  options?: { simulatePressure?: boolean; last?: boolean; tool?: StrokeTool },
): Path2D | null {
  return getOrCreateCachedEntry(points, width, options).path2d;
}

/**
 * Generates an outline polygon in slide units using perfect-freehand.
 * Returns empty array if there are no points.
 */
export function getStrokeOutline(
  points: readonly StrokePoint[],
  width: number,
  options?: { simulatePressure?: boolean; last?: boolean; tool?: StrokeTool },
): number[][] {
  if (points.length === 0) return [];

  const first = points[0];
  if (!first) return [];

  // Single tap/dot: duplicate slightly so perfect-freehand emits a crisp dot.
  const inputPoints =
    points.length === 1
      ? [
          [first.x, first.y, first.pressure || 0.5],
          [first.x + 0.01, first.y + 0.01, first.pressure || 0.5],
        ]
      : points.map((pt) => [pt.x, pt.y, pt.pressure]);

  const params = getToolOutlineParams(options?.tool ?? 'pen', width);
  return getStroke(inputPoints, {
    size: params.size,
    thinning: params.thinning,
    smoothing: params.smoothing,
    streamline: params.streamline,
    simulatePressure: options?.simulatePressure ?? false,
    last: options?.last ?? true,
    start: { taper: 0, cap: params.cap },
    end: { taper: 0, cap: params.cap },
  });
}

/**
 * Spacing- and pressure-preserving light simplification for committed strokes.
 * Unlike pure RDP (which collapses smooth curves to huge sparse spans and breaks
 * perfect-freehand's simulated velocity/pressure), this removes only micro-jitter
 * samples closer than `tolerance` when pressure is unchanged.
 */
export function simplifyForFreehand(
  points: readonly StrokePoint[],
  tolerance: number = STROKE_SIMPLIFICATION_TOLERANCE,
): StrokePoint[] {
  if (points.length <= 2 || tolerance <= 0) {
    return [...points];
  }
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return [...points];

  const kept: StrokePoint[] = [first];
  let prev = first;

  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i];
    if (!curr) continue;
    const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const pressureDelta = Math.abs(curr.pressure - prev.pressure);
    if (dist >= tolerance || pressureDelta >= 0.02) {
      kept.push(curr);
      prev = curr;
    }
  }
  kept.push(last);
  return kept;
}

export function flattenOutline(outline: readonly number[][]): number[] {
  const flat: number[] = [];
  for (const pt of outline) {
    const x = pt[0];
    const y = pt[1];
    if (x !== undefined && y !== undefined) {
      flat.push(x, y);
    }
  }
  return flat;
}

/**
 * Draws a perfect-freehand outline onto a Canvas 2D / Konva context using
 * smooth quadratic Bezier curves (matching SVG outlineToSvgPath) so curves
 * stay crisp when zoomed and on high-DPI screens.
 */
export function traceSmoothOutline(
  ctx: {
    beginPath?: () => void;
    moveTo: (x: number, y: number) => void;
    quadraticCurveTo: (cpx: number, cpy: number, x: number, y: number) => void;
    closePath: () => void;
  },
  outline: readonly number[][],
): void {
  if (outline.length < 2) return;
  const first = outline[0];
  if (!first || first[0] === undefined || first[1] === undefined) return;

  ctx.beginPath?.();
  ctx.moveTo(first[0], first[1]);
  for (let i = 0; i < outline.length; i += 1) {
    const curr = outline[i];
    const next = outline[(i + 1) % outline.length];
    if (
      !curr ||
      !next ||
      curr[0] === undefined ||
      curr[1] === undefined ||
      next[0] === undefined ||
      next[1] === undefined
    ) {
      continue;
    }
    ctx.quadraticCurveTo(curr[0], curr[1], (curr[0] + next[0]) / 2, (curr[1] + next[1]) / 2);
  }
  ctx.closePath();
}

/**
 * Converts a perfect-freehand outline polygon into a smooth SVG path string.
 * Reused for crisp, lightweight page thumbnails and vector exports.
 */
export function outlineToSvgPath(outline: readonly number[][]): string {
  if (outline.length === 0) return '';
  const first = outline[0];
  if (!first || first[0] === undefined || first[1] === undefined) return '';

  const parts: string[] = [`M ${first[0].toFixed(1)} ${first[1].toFixed(1)} Q`];
  for (let i = 0; i < outline.length; i += 1) {
    const curr = outline[i];
    const next = outline[(i + 1) % outline.length];
    if (
      !curr ||
      !next ||
      curr[0] === undefined ||
      curr[1] === undefined ||
      next[0] === undefined ||
      next[1] === undefined
    ) {
      continue;
    }
    const midX = (curr[0] + next[0]) / 2;
    const midY = (curr[1] + next[1]) / 2;
    parts.push(
      `${curr[0].toFixed(1)} ${curr[1].toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`,
    );
  }
  parts.push('Z');
  return parts.join(' ');
}

function pointToSegmentDistance(point: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(point.x - a.x, point.y - a.y);
  const t = Math.max(
    0,
    Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq),
  );
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

/**
 * Checks whether a point in slide units hits a committed stroke (whole-stroke eraser).
 */
export function doesStrokeHitPoint(
  stroke: Stroke,
  point: Point2D,
  extraRadius = 12,
): boolean {
  const threshold = Math.max(stroke.width / 2, 4) + extraRadius;
  const pts = stroke.points;
  if (pts.length === 0) return false;

  const first = pts[0];
  if (pts.length === 1 && first) {
    return Math.hypot(point.x - first.x, point.y - first.y) <= threshold;
  }

  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    if (!a || !b) continue;
    if (pointToSegmentDistance(point, a, b) <= threshold) {
      return true;
    }
  }
  return false;
}

/**
 * Splits a stroke around a circular partial-eraser hit in slide units.
 * Preserves each surviving point's pressure and tilt metadata.
 * Returns `null` if the stroke was not touched, or an array of 0..N surviving strokes.
 */
export function splitStrokeByEraser(
  stroke: Stroke,
  worldPoint: Point2D,
  eraserRadius: number,
): Stroke[] | null {
  // Convert world eraser point into stroke-local coordinates.
  const dx = worldPoint.x - stroke.x;
  const dy = worldPoint.y - stroke.y;
  const rad = (-stroke.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const localPt = {
    x: (dx * cos - dy * sin) / (stroke.scaleX || 1),
    y: (dx * sin + dy * cos) / (stroke.scaleY || 1),
  };
  const scaleFactor = Math.max(
    0.25,
    Math.min(Math.abs(stroke.scaleX), Math.abs(stroke.scaleY)),
  );
  const radius = Math.max(6, eraserRadius / scaleFactor) + Math.max(2, stroke.width * 0.25);

  const pts = stroke.points;
  if (pts.length === 0) return null;

  let touched = false;
  const runs: StrokePoint[][] = [];
  let current: StrokePoint[] = [];

  for (const pt of pts) {
    const dist = Math.hypot(pt.x - localPt.x, pt.y - localPt.y);
    if (dist <= radius) {
      touched = true;
      if (current.length >= 2) {
        runs.push(current);
      }
      current = [];
    } else {
      current.push(pt);
    }
  }
  if (current.length >= 2) {
    runs.push(current);
  }

  // Handle single-point dot strokes or segments whose endpoints lie outside the eraser.
  if (!touched) {
    if (pts.length === 1 && pts[0]) {
      if (Math.hypot(pts[0].x - localPt.x, pts[0].y - localPt.y) <= radius) {
        return [];
      }
      return null;
    }
    const splitRuns: StrokePoint[][] = [];
    let segRun: StrokePoint[] = [];
    for (let i = 0; i < pts.length; i += 1) {
      const curr = pts[i];
      if (!curr) continue;
      if (i === 0) {
        segRun.push(curr);
        continue;
      }
      const prev = pts[i - 1];
      if (prev && pointToSegmentDistance(localPt, prev, curr) <= radius) {
        touched = true;
        if (segRun.length >= 2) splitRuns.push(segRun);
        segRun = [curr];
      } else {
        segRun.push(curr);
      }
    }
    if (!touched) return null;
    if (segRun.length >= 2) splitRuns.push(segRun);
    return splitRuns.map((runPoints) => ({
      ...stroke,
      id: createId(),
      points: runPoints,
    }));
  }

  return runs.map((runPoints, idx) => ({
    ...stroke,
    id: idx === 0 && runs.length === 1 ? stroke.id : createId(),
    points: runPoints,
  }));
}
