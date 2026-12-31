import { memo, useMemo } from 'react';
import { Line } from 'react-konva';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import type { Stroke } from '../model';
import { flattenOutline, getStrokeOutline } from './strokeGeometry';

export interface StrokeShapeProps {
  stroke: Stroke;
  backgroundColor: string;
}

export const StrokeShape = memo(function StrokeShape({
  stroke,
  backgroundColor,
}: StrokeShapeProps) {
  const flatPoints = useMemo(() => {
    const hasPressure = stroke.points.some((pt) => pt.pressure !== 0.5);
    const outline = getStrokeOutline(stroke.points, stroke.width, {
      simulatePressure: !hasPressure,
      last: true,
    });
    return flattenOutline(outline);
  }, [stroke.points, stroke.width]);

  const visibleColor = resolveVisibleStrokeColor(stroke.color, backgroundColor);

  return (
    <Line
      x={stroke.x}
      y={stroke.y}
      rotation={stroke.rotation}
      scaleX={stroke.scaleX}
      scaleY={stroke.scaleY}
      points={flatPoints}
      fill={visibleColor}
      opacity={stroke.opacity}
      closed
      listening={false}
      perfectDrawEnabled={false}
    />
  );
});
