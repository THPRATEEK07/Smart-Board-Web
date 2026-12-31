import type { Point2D } from '../../core/canvas/coordinates';
import { doesStrokeHitPoint } from '../../core/canvas/strokeGeometry';
import { assertNever, type BoardElement } from '../../core/model';

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CornerHandle = 'nw' | 'ne' | 'se' | 'sw';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const MIN_SCALE = 0.1;

export function transformLocalToWorld(point: Point2D, element: BoardElement): Point2D {
  const sx = point.x * element.scaleX;
  const sy = point.y * element.scaleY;
  const rad = element.rotation * DEG_TO_RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: sx * cos - sy * sin + element.x,
    y: sx * sin + sy * cos + element.y,
  };
}

export function transformWorldToLocal(point: Point2D, element: BoardElement): Point2D {
  const dx = point.x - element.x;
  const dy = point.y - element.y;
  const rad = -element.rotation * DEG_TO_RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return {
    x: rx / (element.scaleX || 1),
    y: ry / (element.scaleY || 1),
  };
}

export function getElementBounds(element: BoardElement): RectBox {
  switch (element.type) {
    case 'stroke': {
      const pad =
        Math.max(element.width / 2, 6) *
        Math.max(Math.abs(element.scaleX), Math.abs(element.scaleY));
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const pt of element.points) {
        const w = transformLocalToWorld(pt, element);
        if (w.x < minX) minX = w.x;
        if (w.y < minY) minY = w.y;
        if (w.x > maxX) maxX = w.x;
        if (w.y > maxY) maxY = w.y;
      }
      if (!Number.isFinite(minX)) {
        return { x: element.x, y: element.y, width: 0, height: 0 };
      }
      return {
        x: minX - pad,
        y: minY - pad,
        width: Math.max(12, maxX - minX + pad * 2),
        height: Math.max(12, maxY - minY + pad * 2),
      };
    }
    case 'shape':
    case 'image':
    case 'text': {
      const pad =
        element.type === 'shape'
          ? Math.max(element.strokeWidth / 2, 6) *
            Math.max(Math.abs(element.scaleX), Math.abs(element.scaleY))
          : 0;
      const corners = [
        { x: 0, y: 0 },
        { x: element.width, y: 0 },
        { x: element.width, y: element.height },
        { x: 0, y: element.height },
      ];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const c of corners) {
        const w = transformLocalToWorld(c, element);
        minX = Math.min(minX, w.x);
        minY = Math.min(minY, w.y);
        maxX = Math.max(maxX, w.x);
        maxY = Math.max(maxY, w.y);
      }
      return {
        x: minX - pad,
        y: minY - pad,
        width: Math.max(12, maxX - minX + pad * 2),
        height: Math.max(12, maxY - minY + pad * 2),
      };
    }
    default:
      return assertNever(element);
  }
}

export function getSelectionBounds(elements: readonly BoardElement[]): RectBox | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function hitTestElement(
  element: BoardElement,
  worldPoint: Point2D,
  extraRadius = 14,
): boolean {
  switch (element.type) {
    case 'stroke': {
      const localPoint = transformWorldToLocal(worldPoint, element);
      const localExtra =
        extraRadius / Math.max(0.25, Math.min(Math.abs(element.scaleX), Math.abs(element.scaleY)));
      return doesStrokeHitPoint(element, localPoint, localExtra);
    }
    case 'shape':
    case 'image':
    case 'text': {
      const localPoint = transformWorldToLocal(worldPoint, element);
      const pad = Math.max(
        element.type === 'image' ? 4 : 10,
        extraRadius /
          Math.max(0.25, Math.min(Math.abs(element.scaleX), Math.abs(element.scaleY))),
      );
      return (
        localPoint.x >= -pad &&
        localPoint.x <= element.width + pad &&
        localPoint.y >= -pad &&
        localPoint.y <= element.height + pad
      );
    }
    default:
      return assertNever(element);
  }
}

export function boxesIntersect(a: RectBox, b: RectBox): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function normalizeRect(start: Point2D, end: Point2D): RectBox {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export function isPointInPolygon(point: Point2D, polygon: readonly Point2D[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (!pi || !pj) continue;
    const intersects =
      pi.y > point.y !== pj.y > point.y &&
      point.x < ((pj.x - pi.x) * (point.y - pi.y)) / (pj.y - pi.y || 1e-6) + pi.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function doesElementIntersectLasso(
  element: BoardElement,
  polygon: readonly Point2D[],
): boolean {
  if (polygon.length < 3) return false;
  const bounds = getElementBounds(element);
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  if (isPointInPolygon(center, polygon)) return true;

  switch (element.type) {
    case 'stroke':
      return element.points.some((pt) =>
        isPointInPolygon(transformLocalToWorld(pt, element), polygon),
      );
    case 'shape':
    case 'image':
    case 'text':
      return (
        isPointInPolygon(transformLocalToWorld({ x: 0, y: 0 }, element), polygon) ||
        isPointInPolygon(
          transformLocalToWorld({ x: element.width, y: 0 }, element),
          polygon,
        ) ||
        isPointInPolygon(
          transformLocalToWorld({ x: element.width, y: element.height }, element),
          polygon,
        ) ||
        isPointInPolygon(
          transformLocalToWorld({ x: 0, y: element.height }, element),
          polygon,
        )
      );
    default:
      return assertNever(element);
  }
}

export function getCornerPositions(box: RectBox): Record<CornerHandle, Point2D> {
  return {
    nw: { x: box.x, y: box.y },
    ne: { x: box.x + box.width, y: box.y },
    se: { x: box.x + box.width, y: box.y + box.height },
    sw: { x: box.x, y: box.y + box.height },
  };
}

export function getOppositeCorner(handle: CornerHandle): CornerHandle {
  switch (handle) {
    case 'nw':
      return 'se';
    case 'ne':
      return 'sw';
    case 'se':
      return 'nw';
    case 'sw':
      return 'ne';
  }
}

export function getRotateHandlePosition(box: RectBox, offsetSlideUnits: number): Point2D {
  return {
    x: box.x + box.width / 2,
    y: box.y - offsetSlideUnits,
  };
}

export function angleBetweenDeg(center: Point2D, point: Point2D): number {
  return Math.atan2(point.y - center.y, point.x - center.x) * RAD_TO_DEG;
}

export function moveElement(element: BoardElement, dx: number, dy: number): BoardElement {
  return { ...element, x: element.x + dx, y: element.y + dy };
}

/**
 * Scales an element around a fixed anchor point (the opposite corner of the selection box).
 */
export function scaleElementAroundAnchor(
  element: BoardElement,
  anchor: Point2D,
  factor: number,
): BoardElement {
  const safeFactor = Math.max(MIN_SCALE, factor);
  return {
    ...element,
    x: anchor.x + (element.x - anchor.x) * safeFactor,
    y: anchor.y + (element.y - anchor.y) * safeFactor,
    scaleX: Math.max(MIN_SCALE, element.scaleX * safeFactor),
    scaleY: Math.max(MIN_SCALE, element.scaleY * safeFactor),
  };
}

/**
 * Rotates an element around a shared centre point (supports both single and multi-select).
 */
export function rotateElementAroundCenter(
  element: BoardElement,
  center: Point2D,
  deltaDeg: number,
): BoardElement {
  const rad = deltaDeg * DEG_TO_RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = element.x - center.x;
  const dy = element.y - center.y;
  return {
    ...element,
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
    rotation: element.rotation + deltaDeg,
  };
}
