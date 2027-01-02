import type { BoardElement } from '../model';

export interface WorldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes a fast axis-aligned bounding box in slide/world coordinates for any
 * element. Used for viewport culling (5,000+ items on Big canvas), "Go to my work",
 * "Zoom to fit", and bounded PNG/PDF export.
 */
export function getFastElementBounds(element: BoardElement): WorldRect {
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
      return { x: element.x, y: element.y, width: 1, height: 1 };
    }
    const pad = Math.max(4, element.width * 1.4);
    const sx = element.scaleX || 1;
    const sy = element.scaleY || 1;
    return {
      x: element.x + (minX - pad) * sx,
      y: element.y + (minY - pad) * sy,
      width: Math.max(1, (maxX - minX + pad * 2) * sx),
      height: Math.max(1, (maxY - minY + pad * 2) * sy),
    };
  }

  const w = Math.max(1, element.width * (element.scaleX || 1));
  const h = Math.max(1, element.height * (element.scaleY || 1));
  if (!element.rotation) {
    return { x: element.x, y: element.y, width: w, height: h };
  }
  const rad = (element.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rw = w * cos + h * sin;
  const rh = w * sin + h * cos;
  return {
    x: element.x - (rw - w) / 2,
    y: element.y - (rh - h) / 2,
    width: rw,
    height: rh,
  };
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
 * preserving exact layer order. Crucial for smooth 60fps Big canvas boards with 5,000+ items.
 */
export function getVisibleElements(
  elements: readonly BoardElement[],
  viewRect: WorldRect,
): BoardElement[] {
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
