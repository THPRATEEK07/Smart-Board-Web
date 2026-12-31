import type { ShapeKind } from '../../core/model';

export interface PolySpec {
  points: number[];
  closed: boolean;
  dashed?: boolean;
}

export interface EllipseSpec {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  dashed?: boolean;
}

export interface FillCurveSpec {
  svgPath: string;
  start: [number, number];
  segments: Array<
    | { kind: 'L'; x: number; y: number }
    | { kind: 'Q'; cx: number; cy: number; x: number; y: number }
  >;
}

export interface ShapeGeometrySpec {
  polylines: PolySpec[];
  ellipses: EllipseSpec[];
  arrows: Array<[number, number, number, number]>;
  curves: Array<{
    points: [number, number, number, number, number, number];
    dashed?: boolean;
  }>;
  labels: Array<{ x: number; y: number; text: string; size?: number }>;
  roundedRect?: { x: number; y: number; w: number; h: number; r: number };
  /** Closed outer silhouette for filling 3D shapes without overlapping alpha. */
  fillSilhouette?: FillCurveSpec;
}

const NON_FILLABLE_SHAPES = new Set<ShapeKind>([
  'line',
  'dashed-line',
  'arrow',
  'double-arrow',
  'curve',
  'angle',
  'number-line',
  'axes',
  'quadrant-axes',
]);

/** Returns true for closed 2D and 3D shapes that accept a fill colour. */
export function isFillableShape(kind: ShapeKind): boolean {
  return !NON_FILLABLE_SHAPES.has(kind);
}

/** Converts a 6-digit hex colour and [0..1] opacity into an rgba() CSS string. */
export function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const a = Math.min(1, Math.max(0, opacity));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function regularPoly(w: number, h: number, sides: number, startAngle = -Math.PI / 2): number[] {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pts: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = startAngle + (i * Math.PI * 2) / sides;
    pts.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return pts;
}

function starPoly(w: number, h: number, points = 5): number[] {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pts: number[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const factor = i % 2 === 0 ? 1 : 0.44;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    pts.push(cx + Math.cos(a) * rx * factor, cy + Math.sin(a) * ry * factor);
  }
  return pts;
}

function emptySpec(): ShapeGeometrySpec {
  return { polylines: [], ellipses: [], arrows: [], curves: [], labels: [] };
}

/**
 * Shared vector geometry for Konva canvas, SVG thumbnails, and shape picker previews.
 * Guarantees crisp, identical appearance across white, black, and green pages.
 */
export function buildShapeSpec(
  kind: ShapeKind,
  w: number,
  h: number,
  customPoints?: readonly number[],
): ShapeGeometrySpec {
  const s = emptySpec();

  switch (kind) {
    case 'line':
      s.polylines.push({ points: [0, h / 2, w, h / 2], closed: false });
      return s;
    case 'dashed-line':
      s.polylines.push({ points: [0, h / 2, w, h / 2], closed: false, dashed: true });
      return s;
    case 'arrow':
      s.arrows.push([0, h / 2, w - 6, h / 2]);
      return s;
    case 'double-arrow':
      s.arrows.push([w * 0.5, h / 2, w - 6, h / 2]);
      s.arrows.push([w * 0.5, h / 2, 6, h / 2]);
      return s;
    case 'curve':
      s.curves.push({ points: [0, h * 0.8, w * 0.5, -h * 0.35, w, h * 0.8] });
      return s;
    case 'square':
    case 'rectangle':
      s.roundedRect = { x: 0, y: 0, w, h, r: 2 };
      return s;
    case 'rounded-rectangle':
      s.roundedRect = { x: 0, y: 0, w, h, r: Math.min(36, Math.min(w, h) * 0.22) };
      return s;
    case 'circle':
    case 'ellipse':
      s.ellipses.push({ cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 });
      return s;
    case 'triangle':
      s.polylines.push({ points: [w / 2, 0, w, h, 0, h], closed: true });
      return s;
    case 'right-triangle':
      s.polylines.push({ points: [0, 0, w, h, 0, h], closed: true });
      s.polylines.push({ points: [0, h - 28, 28, h - 28, 28, h], closed: false });
      return s;
    case 'parallelogram':
      s.polylines.push({ points: [w * 0.22, 0, w, 0, w * 0.78, h, 0, h], closed: true });
      return s;
    case 'trapezium':
      s.polylines.push({ points: [w * 0.22, 0, w * 0.78, 0, w, h, 0, h], closed: true });
      return s;
    case 'rhombus':
      s.polylines.push({ points: [w / 2, 0, w, h / 2, w / 2, h, 0, h / 2], closed: true });
      return s;
    case 'pentagon':
      s.polylines.push({ points: regularPoly(w, h, 5), closed: true });
      return s;
    case 'hexagon':
    case 'polygon':
      s.polylines.push({ points: regularPoly(w, h, 6), closed: true });
      return s;
    case 'custom-polygon':
      if (customPoints && customPoints.length >= 6) {
        s.polylines.push({ points: [...customPoints], closed: true });
      } else {
        s.polylines.push({ points: regularPoly(w, h, 5), closed: true });
      }
      return s;
    case 'octagon':
      s.polylines.push({
        points: regularPoly(w, h, 8, -Math.PI / 2 + Math.PI / 8),
        closed: true,
      });
      return s;
    case 'star':
      s.polylines.push({ points: starPoly(w, h, 5), closed: true });
      return s;
    case 'cube':
    case 'cuboid': {
      const dx = w * 0.24;
      const dy = h * 0.24;
      const fw = w - dx;
      const fh = h - dy;
      s.fillSilhouette = {
        svgPath: `M 0 ${dy} L ${dx} 0 L ${w} 0 L ${w} ${fh} L ${fw} ${h} L 0 ${h} Z`,
        start: [0, dy],
        segments: [
          { kind: 'L', x: dx, y: 0 },
          { kind: 'L', x: w, y: 0 },
          { kind: 'L', x: w, y: fh },
          { kind: 'L', x: fw, y: h },
          { kind: 'L', x: 0, y: h },
        ],
      };
      s.polylines.push({ points: [0, dy, fw, dy, fw, h, 0, h], closed: true });
      s.polylines.push({ points: [0, dy, dx, 0, w, 0, fw, dy], closed: false });
      s.polylines.push({ points: [w, 0, w, fh, fw, h], closed: false });
      s.polylines.push({ points: [dx, 0, dx, fh], closed: false, dashed: true });
      s.polylines.push({ points: [dx, fh, 0, h], closed: false, dashed: true });
      s.polylines.push({ points: [dx, fh, w, fh], closed: false, dashed: true });
      return s;
    }
    case 'cylinder': {
      const ry = h * 0.16;
      s.fillSilhouette = {
        svgPath: `M 0 ${ry} Q ${w / 2} ${-ry} ${w} ${ry} L ${w} ${h - ry} Q ${w / 2} ${h + ry} 0 ${h - ry} Z`,
        start: [0, ry],
        segments: [
          { kind: 'Q', cx: w / 2, cy: -ry, x: w, y: ry },
          { kind: 'L', x: w, y: h - ry },
          { kind: 'Q', cx: w / 2, cy: h + ry, x: 0, y: h - ry },
        ],
      };
      s.ellipses.push({ cx: w / 2, cy: ry, rx: w / 2, ry });
      s.polylines.push({ points: [0, ry, 0, h - ry], closed: false });
      s.polylines.push({ points: [w, ry, w, h - ry], closed: false });
      s.curves.push({ points: [0, h - ry, w / 2, h + ry, w, h - ry] });
      s.curves.push({ points: [0, h - ry, w / 2, h - ry * 3, w, h - ry], dashed: true });
      return s;
    }
    case 'cone': {
      const ry = h * 0.16;
      s.fillSilhouette = {
        svgPath: `M ${w / 2} 0 L ${w} ${h - ry} Q ${w / 2} ${h + ry} 0 ${h - ry} Z`,
        start: [w / 2, 0],
        segments: [
          { kind: 'L', x: w, y: h - ry },
          { kind: 'Q', cx: w / 2, cy: h + ry, x: 0, y: h - ry },
        ],
      };
      s.polylines.push({ points: [0, h - ry, w / 2, 0, w, h - ry], closed: false });
      s.curves.push({ points: [0, h - ry, w / 2, h + ry, w, h - ry] });
      s.curves.push({ points: [0, h - ry, w / 2, h - ry * 3, w, h - ry], dashed: true });
      return s;
    }
    case 'sphere':
      s.ellipses.push({ cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 });
      s.curves.push({ points: [0, h / 2, w / 2, h * 0.78, w, h / 2] });
      s.curves.push({ points: [0, h / 2, w / 2, h * 0.22, w, h / 2], dashed: true });
      return s;
    case 'pyramid': {
      const apex = { x: w * 0.5, y: 0 };
      const bl = { x: 0, y: h * 0.88 };
      const bm = { x: w * 0.68, y: h };
      const br = { x: w, y: h * 0.74 };
      const back = { x: w * 0.32, y: h * 0.64 };
      s.fillSilhouette = {
        svgPath: `M ${apex.x} ${apex.y} L ${br.x} ${br.y} L ${bm.x} ${bm.y} L ${bl.x} ${bl.y} Z`,
        start: [apex.x, apex.y],
        segments: [
          { kind: 'L', x: br.x, y: br.y },
          { kind: 'L', x: bm.x, y: bm.y },
          { kind: 'L', x: bl.x, y: bl.y },
        ],
      };
      s.polylines.push({ points: [apex.x, apex.y, bl.x, bl.y, bm.x, bm.y, br.x, br.y, apex.x, apex.y], closed: false });
      s.polylines.push({ points: [apex.x, apex.y, bm.x, bm.y], closed: false });
      s.polylines.push({ points: [apex.x, apex.y, back.x, back.y], closed: false, dashed: true });
      s.polylines.push({ points: [bl.x, bl.y, back.x, back.y, br.x, br.y], closed: false, dashed: true });
      return s;
    }
    case 'number-line': {
      const cy = h / 2;
      s.arrows.push([w * 0.5, cy, w - 8, cy]);
      s.arrows.push([w * 0.5, cy, 8, cy]);
      const vals = [-3, -2, -1, 0, 1, 2, 3];
      vals.forEach((v, idx) => {
        const tx = w * (0.14 + idx * 0.12);
        s.polylines.push({ points: [tx, cy - 12, tx, cy + 12], closed: false });
        s.labels.push({ x: tx - 14, y: cy + 18, text: String(v), size: 22 });
      });
      return s;
    }
    case 'axes': {
      const cx = w / 2;
      const cy = h / 2;
      s.arrows.push([12, cy, w - 12, cy]);
      s.arrows.push([cx, h - 12, cx, 12]);
      for (const t of [-0.36, -0.18, 0.18, 0.36]) {
        s.polylines.push({ points: [cx + t * w, cy - 10, cx + t * w, cy + 10], closed: false });
      }
      for (const t of [-0.34, -0.17, 0.17, 0.34]) {
        s.polylines.push({ points: [cx - 10, cy + t * h, cx + 10, cy + t * h], closed: false });
      }
      s.labels.push({ x: w - 30, y: cy + 12, text: 'x', size: 28 });
      s.labels.push({ x: cx + 14, y: 8, text: 'y', size: 28 });
      return s;
    }
    case 'quadrant-axes': {
      const ox = 40;
      const oy = h - 40;
      s.arrows.push([ox, oy, w - 12, oy]);
      s.arrows.push([ox, oy, ox, 12]);
      for (let i = 1; i <= 4; i += 1) {
        const tx = ox + ((w - ox - 44) * i) / 4;
        const ty = oy - ((oy - 44) * i) / 4;
        s.polylines.push({ points: [tx, oy - 9, tx, oy + 9], closed: false });
        s.polylines.push({ points: [ox - 9, ty, ox + 9, ty], closed: false });
      }
      s.labels.push({ x: ox - 28, y: oy + 10, text: '0', size: 22 });
      s.labels.push({ x: w - 28, y: oy + 12, text: 'x', size: 28 });
      s.labels.push({ x: ox + 12, y: 8, text: 'y', size: 28 });
      return s;
    }
    case 'angle':
      return s;
  }
}
