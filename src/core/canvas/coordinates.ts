import { STROKE_SIMPLIFICATION_TOLERANCE, type StrokePoint } from '../model/types';

export interface Point2D {
  x: number;
  y: number;
}

export interface ViewportState {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export const MIN_VIEWPORT_SCALE = 0.1;
export const MAX_VIEWPORT_SCALE = 5;

export function clampScale(scale: number): number {
  return Math.min(MAX_VIEWPORT_SCALE, Math.max(MIN_VIEWPORT_SCALE, scale));
}

export function screenToSlide(screenPoint: Point2D, viewport: ViewportState): Point2D {
  return {
    x: (screenPoint.x - viewport.offsetX) / viewport.scale,
    y: (screenPoint.y - viewport.offsetY) / viewport.scale,
  };
}

export function slideToScreen(slidePoint: Point2D, viewport: ViewportState): Point2D {
  return {
    x: slidePoint.x * viewport.scale + viewport.offsetX,
    y: slidePoint.y * viewport.scale + viewport.offsetY,
  };
}

/**
 * Computes a centred viewport that fits the entire slide inside the container
 * with comfortable breathing room around the edges.
 */
export function computeFitViewport(
  containerWidth: number,
  containerHeight: number,
  slideWidth: number,
  slideHeight: number,
  padding = 24,
): ViewportState {
  if (
    containerWidth <= 0 ||
    containerHeight <= 0 ||
    slideWidth <= 0 ||
    slideHeight <= 0
  ) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }

  const availableWidth = Math.max(1, containerWidth - padding * 2);
  const availableHeight = Math.max(1, containerHeight - padding * 2);
  const rawScale = Math.min(availableWidth / slideWidth, availableHeight / slideHeight);
  const scale = clampScale(rawScale);

  const offsetX = (containerWidth - slideWidth * scale) / 2;
  const offsetY = (containerHeight - slideHeight * scale) / 2;

  return { scale, offsetX, offsetY };
}

function perpendicularDistance(
  point: StrokePoint,
  lineStart: StrokePoint,
  lineEnd: StrokePoint,
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) {
    return Math.hypot(point.x - lineStart.x, point.y - lineStart.y);
  }
  const t = ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lengthSq;
  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  return Math.hypot(point.x - projX, point.y - projY);
}

/**
 * Light Ramer-Douglas-Peucker simplification in slide units.
 * Always keeps endpoints and preserves each kept point's pressure and tilt.
 */
export function simplifyStrokePoints(
  points: readonly StrokePoint[],
  tolerance: number = STROKE_SIMPLIFICATION_TOLERANCE,
): StrokePoint[] {
  if (points.length <= 2 || tolerance <= 0) {
    return [...points];
  }

  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) {
    return [...points];
  }

  let maxDistance = -1;
  let splitIndex = 0;

  for (let i = 1; i < points.length - 1; i += 1) {
    const point = points[i];
    if (!point) continue;
    const distance = perpendicularDistance(point, first, last);
    if (distance > maxDistance) {
      maxDistance = distance;
      splitIndex = i;
    }
  }

  if (maxDistance > tolerance) {
    const left = simplifyStrokePoints(points.slice(0, splitIndex + 1), tolerance);
    const right = simplifyStrokePoints(points.slice(splitIndex), tolerance);
    return [...left.slice(0, -1), ...right];
  }

  return [first, last];
}
