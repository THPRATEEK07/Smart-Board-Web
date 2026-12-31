import { memo, useMemo } from 'react';
import { Shape } from 'react-konva';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import type { Stroke } from '../model';
import { getStrokeOutline, traceSmoothOutline } from './strokeGeometry';

export interface StrokeShapeProps {
  stroke: Stroke;
  backgroundColor: string;
}

export const StrokeShape = memo(function StrokeShape({
  stroke,
  backgroundColor,
}: StrokeShapeProps) {
  const outline = useMemo(() => {
    const hasPressure = stroke.points.some((pt) => pt.pressure !== 0.5);
    return getStrokeOutline(stroke.points, stroke.width, {
      simulatePressure: !hasPressure,
      last: true,
    });
  }, [stroke.points, stroke.width]);

  const visibleColor = resolveVisibleStrokeColor(stroke.color, backgroundColor);

  return (
    <Shape
      x={stroke.x}
      y={stroke.y}
      rotation={stroke.rotation}
      scaleX={stroke.scaleX}
      scaleY={stroke.scaleY}
      fill={visibleColor}
      opacity={stroke.opacity}
      listening={false}
      perfectDrawEnabled={false}
      sceneFunc={(ctx, shape) => {
        traceSmoothOutline(ctx, outline);
        ctx.fillShape(shape);
      }}
    />
  );
});
