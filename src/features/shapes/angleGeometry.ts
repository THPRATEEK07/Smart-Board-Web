import type { Point2D } from '../../core/canvas/coordinates';
import type { ShapeElement } from '../../core/model';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function getAngleArms(element: ShapeElement): {
  arm1Deg: number;
  arm2Deg: number;
  sweepDeg: number;
} {
  const arm1Deg = normalizeDeg(element.arm1AngleDeg ?? 0);
  const arm2Deg = normalizeDeg(element.arm2AngleDeg ?? element.angleDeg ?? 45);
  const sweepDeg = normalizeDeg(arm2Deg - arm1Deg);
  return { arm1Deg, arm2Deg, sweepDeg };
}

export interface AngleGeometry {
  vertex: Point2D;
  armLength: number;
  arm1End: Point2D;
  arm2End: Point2D;
  arm1Deg: number;
  arm2Deg: number;
  sweepDeg: number;
  arcRadius: number;
  labelPos: Point2D;
}

function rayEnd(vertex: Point2D, length: number, mathDeg: number): Point2D {
  const rad = -mathDeg * DEG_TO_RAD;
  return {
    x: vertex.x + Math.cos(rad) * length,
    y: vertex.y + Math.sin(rad) * length,
  };
}

export function computeAngleGeometry(element: ShapeElement): AngleGeometry {
  const vertex: Point2D = { x: element.width / 2, y: element.height / 2 };
  const armLength = Math.max(40, Math.min(element.width, element.height) * 0.44);
  const { arm1Deg, arm2Deg, sweepDeg } = getAngleArms(element);
  const arm1End = rayEnd(vertex, armLength, arm1Deg);
  const arm2End = rayEnd(vertex, armLength, arm2Deg);
  const arcRadius = Math.max(28, Math.min(64, armLength * 0.42));
  const midDeg = normalizeDeg(arm1Deg + sweepDeg / 2);
  const labelPos = rayEnd(vertex, arcRadius + 32, midDeg);

  return {
    vertex,
    armLength,
    arm1End,
    arm2End,
    arm1Deg,
    arm2Deg,
    sweepDeg,
    arcRadius,
    labelPos,
  };
}

/**
 * Converts a local point relative to the angle's vertex into math CCW degrees [0..360).
 */
export function localPointToAngleDeg(vertex: Point2D, point: Point2D): number {
  const dx = point.x - vertex.x;
  const dy = -(point.y - vertex.y);
  return normalizeDeg(Math.atan2(dy, dx) * RAD_TO_DEG);
}

/**
 * Builds an SVG arc path (supports both acute <=180° and reflex >180° sweeps).
 */
export function buildAngleArcSvgPath(geom: AngleGeometry): string {
  const start = rayEnd(geom.vertex, geom.arcRadius, geom.arm1Deg);
  const end = rayEnd(geom.vertex, geom.arcRadius, geom.arm2Deg);
  if (geom.sweepDeg <= 0.5) return '';
  if (geom.sweepDeg >= 359.5) {
    const opp = rayEnd(geom.vertex, geom.arcRadius, geom.arm1Deg + 180);
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${geom.arcRadius} ${geom.arcRadius} 0 1 0 ${opp.x.toFixed(1)} ${opp.y.toFixed(1)} A ${geom.arcRadius} ${geom.arcRadius} 0 1 0 ${start.x.toFixed(1)} ${start.y.toFixed(1)}`;
  }
  const largeArc = geom.sweepDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${geom.arcRadius} ${geom.arcRadius} 0 ${largeArc} 0 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}
