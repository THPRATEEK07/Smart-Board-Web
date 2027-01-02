import {
  screenToSlide,
  type Point2D,
  type ViewportState,
} from '../../core/canvas/coordinates';
import { getEffectiveShapeMetrics } from '../../core/canvas/zoomSizing';
import type { ShapeElement, ShapeKind, Slide } from '../../core/model';
import { createId } from '../../shared/utils/id';
import { isFillableShape } from './shapePaths';

export type ShapeCategory = 'lines' | '2d' | '3d' | 'maths';

export interface ShapeCatalogEntry {
  readonly kind: ShapeKind;
  readonly category: ShapeCategory;
  readonly label: string;
  readonly defaultWidth: number;
  readonly defaultHeight: number;
  readonly angleDeg?: number;
}

export const SHAPE_CATEGORIES: readonly { id: ShapeCategory; label: string }[] = [
  { id: 'lines', label: 'Lines' },
  { id: '2d', label: '2D' },
  { id: '3d', label: '3D' },
  { id: 'maths', label: 'Maths' },
] as const;

export const SHAPE_CATALOG: readonly ShapeCatalogEntry[] = [
  // Lines
  { kind: 'line', category: 'lines', label: 'Line', defaultWidth: 360, defaultHeight: 24 },
  { kind: 'dashed-line', category: 'lines', label: 'Dashed line', defaultWidth: 360, defaultHeight: 24 },
  { kind: 'arrow', category: 'lines', label: 'Arrow', defaultWidth: 360, defaultHeight: 36 },
  { kind: 'double-arrow', category: 'lines', label: 'Double arrow', defaultWidth: 380, defaultHeight: 36 },
  { kind: 'curve', category: 'lines', label: 'Curve', defaultWidth: 360, defaultHeight: 160 },
  // 2D
  { kind: 'square', category: '2d', label: 'Square', defaultWidth: 250, defaultHeight: 250 },
  { kind: 'rectangle', category: '2d', label: 'Rectangle', defaultWidth: 340, defaultHeight: 220 },
  { kind: 'rounded-rectangle', category: '2d', label: 'Rounded rect', defaultWidth: 340, defaultHeight: 220 },
  { kind: 'circle', category: '2d', label: 'Circle', defaultWidth: 260, defaultHeight: 260 },
  { kind: 'ellipse', category: '2d', label: 'Ellipse', defaultWidth: 340, defaultHeight: 210 },
  { kind: 'triangle', category: '2d', label: 'Triangle', defaultWidth: 300, defaultHeight: 250 },
  { kind: 'right-triangle', category: '2d', label: 'Right triangle', defaultWidth: 280, defaultHeight: 240 },
  { kind: 'parallelogram', category: '2d', label: 'Parallelogram', defaultWidth: 340, defaultHeight: 210 },
  { kind: 'trapezium', category: '2d', label: 'Trapezium', defaultWidth: 340, defaultHeight: 210 },
  { kind: 'rhombus', category: '2d', label: 'Rhombus', defaultWidth: 260, defaultHeight: 260 },
  { kind: 'pentagon', category: '2d', label: 'Pentagon', defaultWidth: 270, defaultHeight: 260 },
  { kind: 'hexagon', category: '2d', label: 'Hexagon', defaultWidth: 280, defaultHeight: 250 },
  { kind: 'octagon', category: '2d', label: 'Octagon', defaultWidth: 260, defaultHeight: 260 },
  { kind: 'star', category: '2d', label: 'Star', defaultWidth: 280, defaultHeight: 270 },
  // 3D
  { kind: 'cube', category: '3d', label: 'Cube', defaultWidth: 260, defaultHeight: 260 },
  { kind: 'cuboid', category: '3d', label: 'Cuboid', defaultWidth: 360, defaultHeight: 240 },
  { kind: 'cylinder', category: '3d', label: 'Cylinder', defaultWidth: 220, defaultHeight: 300 },
  { kind: 'cone', category: '3d', label: 'Cone', defaultWidth: 240, defaultHeight: 300 },
  { kind: 'sphere', category: '3d', label: 'Sphere', defaultWidth: 260, defaultHeight: 260 },
  { kind: 'pyramid', category: '3d', label: 'Pyramid', defaultWidth: 280, defaultHeight: 290 },
  // Maths
  { kind: 'angle', category: 'maths', label: 'Angle', defaultWidth: 340, defaultHeight: 340, angleDeg: 45 },
  { kind: 'number-line', category: 'maths', label: 'Number line', defaultWidth: 520, defaultHeight: 110 },
  { kind: 'axes', category: 'maths', label: 'Axes', defaultWidth: 440, defaultHeight: 360 },
  { kind: 'quadrant-axes', category: 'maths', label: '1st quadrant', defaultWidth: 420, defaultHeight: 340 },
] as const;

export function getShapeCatalogEntry(kind: ShapeKind): ShapeCatalogEntry {
  return (
    SHAPE_CATALOG.find((item) => item.kind === kind) ?? {
      kind: 'rectangle',
      category: '2d',
      label: 'Rectangle',
      defaultWidth: 340,
      defaultHeight: 220,
    }
  );
}

export function createCenteredShape(
  kind: ShapeKind,
  slide: Slide,
  viewport: ViewportState & { containerWidth: number; containerHeight: number },
  color: string,
  strokeWidth: number,
  fill?: { color: string | null; opacity: number },
  isCanvas = false,
): ShapeElement {
  const entry = getShapeCatalogEntry(kind);
  const metrics = getEffectiveShapeMetrics(
    entry.defaultWidth,
    entry.defaultHeight,
    strokeWidth,
    viewport.scale,
    isCanvas,
  );
  const centerScreen: Point2D =
    viewport.containerWidth > 0 && viewport.containerHeight > 0
      ? { x: viewport.containerWidth / 2, y: viewport.containerHeight / 2 }
      : {
          x: (slide.width / 2) * viewport.scale + viewport.offsetX,
          y: (slide.height / 2) * viewport.scale + viewport.offsetY,
        };
  const centerSlide = screenToSlide(centerScreen, viewport);
  const x = isCanvas
    ? centerSlide.x - metrics.width / 2
    : Math.max(
        24,
        Math.min(slide.width - metrics.width - 24, centerSlide.x - metrics.width / 2),
      );
  const y = isCanvas
    ? centerSlide.y - metrics.height / 2
    : Math.max(
        24,
        Math.min(slide.height - metrics.height - 24, centerSlide.y - metrics.height / 2),
      );

  return {
    id: createId(),
    type: 'shape',
    shape: kind,
    x,
    y,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    width: metrics.width,
    height: metrics.height,
    color,
    strokeWidth: metrics.strokeWidth,
    ...(fill?.color && isFillableShape(kind)
      ? { fillColor: fill.color, fillOpacity: Math.min(1, Math.max(0.05, fill.opacity)) }
      : {}),
    ...(entry.angleDeg !== undefined
      ? { angleDeg: entry.angleDeg, arm1AngleDeg: 0, arm2AngleDeg: entry.angleDeg }
      : {}),
  };
}

/**
 * Converts world-space polygon vertices into a tight bounding-box ShapeElement
 * preserving fill colour/opacity and full select/transform/backup support.
 */
export function createCustomPolygonShape(
  vertices: readonly Point2D[],
  color: string,
  strokeWidth: number,
  fill?: { color: string | null; opacity: number },
): ShapeElement | null {
  if (vertices.length < 3) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const v of vertices) {
    if (v.x < minX) minX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.x > maxX) maxX = v.x;
    if (v.y > maxY) maxY = v.y;
  }
  const width = Math.max(16, maxX - minX);
  const height = Math.max(16, maxY - minY);
  const customPoints: number[] = [];
  for (const v of vertices) {
    customPoints.push(v.x - minX, v.y - minY);
  }
  return {
    id: createId(),
    type: 'shape',
    shape: 'custom-polygon',
    x: minX,
    y: minY,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    width,
    height,
    color,
    strokeWidth: Math.max(4, strokeWidth),
    customPoints,
    ...(fill?.color
      ? { fillColor: fill.color, fillOpacity: Math.min(1, Math.max(0.05, fill.opacity)) }
      : {}),
  };
}
