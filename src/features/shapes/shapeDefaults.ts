import {
  screenToSlide,
  type Point2D,
  type ViewportState,
} from '../../core/canvas/coordinates';
import type { ShapeElement, ShapeKind, Slide } from '../../core/model';
import { createId } from '../../shared/utils/id';

export interface ShapeCatalogEntry {
  readonly kind: ShapeKind;
  readonly label: string;
  readonly defaultWidth: number;
  readonly defaultHeight: number;
  readonly angleDeg?: number;
}

export const SHAPE_CATALOG: readonly ShapeCatalogEntry[] = [
  { kind: 'line', label: 'Line', defaultWidth: 360, defaultHeight: 24 },
  { kind: 'arrow', label: 'Arrow', defaultWidth: 360, defaultHeight: 36 },
  { kind: 'rectangle', label: 'Rectangle', defaultWidth: 340, defaultHeight: 220 },
  { kind: 'circle', label: 'Circle', defaultWidth: 260, defaultHeight: 260 },
  { kind: 'triangle', label: 'Triangle', defaultWidth: 300, defaultHeight: 250 },
  { kind: 'polygon', label: 'Hexagon', defaultWidth: 280, defaultHeight: 250 },
  { kind: 'angle', label: 'Angle', defaultWidth: 340, defaultHeight: 340, angleDeg: 45 },
  { kind: 'axes', label: 'Axes', defaultWidth: 440, defaultHeight: 360 },
] as const;

export function getShapeCatalogEntry(kind: ShapeKind): ShapeCatalogEntry {
  return (
    SHAPE_CATALOG.find((item) => item.kind === kind) ?? {
      kind: 'rectangle',
      label: 'Rectangle',
      defaultWidth: 340,
      defaultHeight: 220,
    }
  );
}

/**
 * Places a new shape in the centre of the visible board viewport (in slide units),
 * clamped safely inside the page boundaries.
 */
export function createCenteredShape(
  kind: ShapeKind,
  slide: Slide,
  viewport: ViewportState & { containerWidth: number; containerHeight: number },
  color: string,
  strokeWidth: number,
): ShapeElement {
  const entry = getShapeCatalogEntry(kind);
  const centerScreen: Point2D =
    viewport.containerWidth > 0 && viewport.containerHeight > 0
      ? { x: viewport.containerWidth / 2, y: viewport.containerHeight / 2 }
      : {
          x: (slide.width / 2) * viewport.scale + viewport.offsetX,
          y: (slide.height / 2) * viewport.scale + viewport.offsetY,
        };
  const centerSlide = screenToSlide(centerScreen, viewport);
  const x = Math.max(
    24,
    Math.min(slide.width - entry.defaultWidth - 24, centerSlide.x - entry.defaultWidth / 2),
  );
  const y = Math.max(
    24,
    Math.min(
      slide.height - entry.defaultHeight - 24,
      centerSlide.y - entry.defaultHeight / 2,
    ),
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
    width: entry.defaultWidth,
    height: entry.defaultHeight,
    color,
    strokeWidth: Math.max(4, strokeWidth),
    ...(entry.angleDeg !== undefined
      ? { angleDeg: entry.angleDeg, arm1AngleDeg: 0, arm2AngleDeg: entry.angleDeg }
      : {}),
  };
}

export function getHexagonPoints(width: number, height: number): number[] {
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2;
  const ry = height / 2;
  const pts: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    const theta = (Math.PI / 3) * i - Math.PI / 2;
    pts.push(cx + Math.cos(theta) * rx, cy + Math.sin(theta) * ry);
  }
  return pts;
}

export function getTrianglePoints(width: number, height: number): number[] {
  return [width / 2, 0, width, height, 0, height];
}

export function getAngleRayEnd(
  vertex: Point2D,
  length: number,
  angleDeg: number,
): Point2D {
  const rad = (-angleDeg * Math.PI) / 180;
  return {
    x: vertex.x + Math.cos(rad) * length,
    y: vertex.y + Math.sin(rad) * length,
  };
}
