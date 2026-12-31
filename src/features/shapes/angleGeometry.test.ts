import { describe, expect, it } from 'vitest';
import type { ShapeElement } from '../../core/model';
import {
  buildAngleArcSvgPath,
  computeAngleGeometry,
  localPointToAngleDeg,
} from './angleGeometry';

function makeAngle(overrides?: Partial<ShapeElement>): ShapeElement {
  return {
    id: 'ang-1',
    type: 'shape',
    shape: 'angle',
    x: 200,
    y: 200,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    width: 340,
    height: 340,
    color: '#1B2028',
    strokeWidth: 8,
    ...overrides,
  };
}

describe('angleGeometry', () => {
  it('supports legacy v1 angle shapes with only angleDeg set', () => {
    const g = computeAngleGeometry(makeAngle({ angleDeg: 60 }));
    expect(g.arm1Deg).toBe(0);
    expect(g.arm2Deg).toBe(60);
    expect(g.sweepDeg).toBe(60);
  });

  it('computes acute, obtuse, and reflex sweeps across 0 to 360 degrees', () => {
    const acute = computeAngleGeometry(makeAngle({ arm1AngleDeg: 0, arm2AngleDeg: 45 }));
    expect(acute.sweepDeg).toBe(45);

    const reflex = computeAngleGeometry(
      makeAngle({ arm1AngleDeg: 0, arm2AngleDeg: 270 }),
    );
    expect(reflex.sweepDeg).toBe(270);
    expect(buildAngleArcSvgPath(reflex)).toContain(' 1 0 ');

    const wrapped = computeAngleGeometry(
      makeAngle({ arm1AngleDeg: 350, arm2AngleDeg: 20 }),
    );
    expect(wrapped.sweepDeg).toBe(30);
  });

  it('converts dragged local handle points to math CCW degrees', () => {
    const v = { x: 170, y: 170 };
    expect(localPointToAngleDeg(v, { x: 270, y: 170 })).toBeCloseTo(0, 3);
    expect(localPointToAngleDeg(v, { x: 170, y: 70 })).toBeCloseTo(90, 3);
    expect(localPointToAngleDeg(v, { x: 70, y: 170 })).toBeCloseTo(180, 3);
    expect(localPointToAngleDeg(v, { x: 170, y: 270 })).toBeCloseTo(270, 3);
  });
});
