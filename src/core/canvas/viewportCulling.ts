import type { BoardElement } from '../model';

export interface WorldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const elementBoundsCache = new WeakMap<BoardElement, WorldRect>();

/**
 * Computes (and caches per immutable element reference) a fast axis-aligned
 * bounding box in slide/world coordinates for any element. Used for viewport
 * culling (5,000+ items on Big canvas), "Go to my work", "Zoom to fit", and export.
 */
export function getFastElementBounds(element: BoardElement): WorldRect {
  const cached = elementBoundsCache.get(element);
  if (cached) return cached;

  let bounds: WorldRect;
  if (element.type === 'stroke') {
    const pts = element.points;
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < pts.length; i += 1) {
      const pt = pts[i];
      if (!pt) continue;
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    if (!Number.isFinite(minX)) {
      bounds = { x: element.x, y: element.y, width: 1, height: 1 };
    } else {
      const pad = Math.max(4, element.width * 1.4);
      const sx = element.scaleX || 1;
      const sy = element.scaleY || 1;
      bounds = {
        x: element.x + (minX - pad) * sx,
        y: element.y + (minY - pad) * sy,
        width: Math.max(1, (maxX - minX + pad * 2) * sx),
        height: Math.max(1, (maxY - minY + pad * 2) * sy),
      };
    }
  } else {
    const w = Math.max(1, element.width * (element.scaleX || 1));
    const h = Math.max(1, element.height * (element.scaleY || 1));
    if (!element.rotation) {
      bounds = { x: element.x, y: element.y, width: w, height: h };
    } else {
      const rad = (element.rotation * Math.PI) / 180;
      const cos = Math.abs(Math.cos(rad));
      const sin = Math.abs(Math.sin(rad));
      const rw = w * cos + h * sin;
      const rh = w * sin + h * cos;
      bounds = {
        x: element.x - (rw - w) / 2,
        y: element.y - (rh - h) / 2,
        width: rw,
        height: rh,
      };
    }
  }

  elementBoundsCache.set(element, bounds);
  return bounds;
}

const SPATIAL_CELL_SIZE = 600;
const MAX_CELLS_PER_ELEMENT = 16;
const MAX_QUERY_CELLS = 400;

interface SpatialIndex {
  elements: readonly BoardElement[];
  bounds: WorldRect[];
  buckets: Map<string, number[]>;
  oversized: number[];
  seenStamp: Uint32Array;
  stamp: number;
}

const spatialIndexCache = new WeakMap<readonly BoardElement[], SpatialIndex>();

function buildSpatialIndex(elements: readonly BoardElement[]): SpatialIndex {
  const bounds: WorldRect[] = new Array(elements.length);
  const buckets = new Map<string, number[]>();
  const oversized: number[] = [];

  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    if (!el) continue;
    const b = getFastElementBounds(el);
    bounds[i] = b;

    const minCx = Math.floor(b.x / SPATIAL_CELL_SIZE);
    const maxCx = Math.floor((b.x + b.width) / SPATIAL_CELL_SIZE);
    const minCy = Math.floor(b.y / SPATIAL_CELL_SIZE);
    const maxCy = Math.floor((b.y + b.height) / SPATIAL_CELL_SIZE);
    const cellCount = (maxCx - minCx + 1) * (maxCy - minCy + 1);
    if (cellCount > MAX_CELLS_PER_ELEMENT) {
      oversized.push(i);
      continue;
    }
    for (let cy = minCy; cy <= maxCy; cy += 1) {
      for (let cx = minCx; cx <= maxCx; cx += 1) {
        const key = `${cx},${cy}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = [];
          buckets.set(key, bucket);
        }
        bucket.push(i);
      }
    }
  }

  return {
    elements,
    bounds,
    buckets,
    oversized,
    seenStamp: new Uint32Array(elements.length),
    stamp: 0,
  };
}

function getSpatialIndex(elements: readonly BoardElement[]): SpatialIndex {
  const cached = spatialIndexCache.get(elements);
  if (cached) return cached;
  const built = buildSpatialIndex(elements);
  spatialIndexCache.set(elements, built);
  return built;
}

export function getVisibleWorldRect(
  containerWidth: number,
  containerHeight: number,
  scale: number,
  offsetX: number,
  offsetY: number,
  marginScreenPx = 120,
): WorldRect {
  const safeScale = Math.max(0.05, scale);
  const pad = marginScreenPx / safeScale;
  return {
    x: -offsetX / safeScale - pad,
    y: -offsetY / safeScale - pad,
    width: containerWidth / safeScale + pad * 2,
    height: containerHeight / safeScale + pad * 2,
  };
}

export function rectsIntersect(a: WorldRect, b: WorldRect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

/**
 * Returns only elements intersecting the visible world rectangle (plus margin),
 * preserving exact layer order. Uses a cached bucket index for 5,000+ item boards.
 */
export function getVisibleElements(
  elements: readonly BoardElement[],
  viewRect: WorldRect,
): BoardElement[] {
  if (elements.length === 0) return [];
  if (elements.length < 120) {
    const out: BoardElement[] = [];
    for (let i = 0; i < elements.length; i += 1) {
      const el = elements[i];
      if (!el) continue;
      if (rectsIntersect(getFastElementBounds(el), viewRect)) {
        out.push(el);
      }
    }
    return out;
  }

  const index = getSpatialIndex(elements);
  const minCx = Math.floor(viewRect.x / SPATIAL_CELL_SIZE);
  const maxCx = Math.floor((viewRect.x + viewRect.width) / SPATIAL_CELL_SIZE);
  const minCy = Math.floor(viewRect.y / SPATIAL_CELL_SIZE);
  const maxCy = Math.floor((viewRect.y + viewRect.height) / SPATIAL_CELL_SIZE);
  const queryCells = (maxCx - minCx + 1) * (maxCy - minCy + 1);

  // At extreme zoom-out where the viewport spans hundreds of cells, a linear pass
  // over pre-cached bounds is faster than hashing hundreds of bucket keys.
  if (queryCells > MAX_QUERY_CELLS) {
    const out: BoardElement[] = [];
    for (let i = 0; i < elements.length; i += 1) {
      const el = elements[i];
      const b = index.bounds[i];
      if (el && b && rectsIntersect(b, viewRect)) {
        out.push(el);
      }
    }
    return out;
  }

  index.stamp += 1;
  if (index.stamp === 0) {
    index.seenStamp.fill(0);
    index.stamp = 1;
  }
  const stamp = index.stamp;
  const matched: number[] = [];

  for (let i = 0; i < index.oversized.length; i += 1) {
    const idx = index.oversized[i];
    if (idx === undefined) continue;
    const b = index.bounds[idx];
    if (b && rectsIntersect(b, viewRect)) {
      index.seenStamp[idx] = stamp;
      matched.push(idx);
    }
  }

  for (let cy = minCy; cy <= maxCy; cy += 1) {
    for (let cx = minCx; cx <= maxCx; cx += 1) {
      const bucket = index.buckets.get(`${cx},${cy}`);
      if (!bucket) continue;
      for (let j = 0; j < bucket.length; j += 1) {
        const idx = bucket[j];
        if (idx === undefined || index.seenStamp[idx] === stamp) continue;
        index.seenStamp[idx] = stamp;
        const b = index.bounds[idx];
        if (b && rectsIntersect(b, viewRect)) {
          matched.push(idx);
        }
      }
    }
  }

  matched.sort((a, b) => a - b);
  const out: BoardElement[] = new Array(matched.length);
  for (let i = 0; i < matched.length; i += 1) {
    const el = elements[matched[i] ?? 0];
    if (el) out[i] = el;
  }
  return out;
}

/**
 * Computes tight world bounding box around all elements (for "Go to my work",
 * "Zoom to fit", and "Export all content"). Returns `null` when empty.
 */
export function computeAllElementsBounds(
  elements: readonly BoardElement[],
): WorldRect | null {
  if (elements.length === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    if (!el) continue;
    const b = getFastElementBounds(el);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}
