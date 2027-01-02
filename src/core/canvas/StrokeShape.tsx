import { memo, useMemo } from 'react';
import { Shape } from 'react-konva';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import type { Stroke } from '../model';
import {
  getCachedStrokeOutline,
  getCachedStrokePath2D,
  traceSmoothOutline,
} from './strokeGeometry';

export interface StrokeShapeProps {
  stroke: Stroke;
  backgroundColor: string;
}

export const StrokeShape = memo(function StrokeShape({
  stroke,
  backgroundColor,
}: StrokeShapeProps) {
  const { outline, path2d } = useMemo(() => {
    const hasPressure = stroke.points.some((pt) => pt.pressure !== 0.5);
    const opts = {
      simulatePressure: !hasPressure,
      last: true,
      tool: stroke.tool,
    };
    return {
      outline: getCachedStrokeOutline(stroke.points, stroke.width, opts),
      path2d: getCachedStrokePath2D(stroke.points, stroke.width, opts),
    };
  }, [stroke.points, stroke.tool, stroke.width]);

  const visibleColor = resolveVisibleStrokeColor(stroke.color, backgroundColor);
  const effectiveOpacity =
    stroke.tool === 'pencil'
      ? Math.min(1, stroke.opacity * 0.78)
      : stroke.opacity;

  return (
    <Shape
      x={stroke.x}
      y={stroke.y}
      rotation={stroke.rotation}
      scaleX={stroke.scaleX}
      scaleY={stroke.scaleY}
      fill={visibleColor}
      opacity={effectiveOpacity}
      listening={false}
      perfectDrawEnabled={false}
      sceneFunc={(ctx, shape) => {
        if (path2d && ctx._context) {
          ctx._context.fillStyle = visibleColor;
          ctx._context.globalAlpha *= effectiveOpacity;
          ctx._context.fill(path2d);
          return;
        }
        traceSmoothOutline(ctx, outline);
        ctx.fillShape(shape);
      }}
    />
  );
});
