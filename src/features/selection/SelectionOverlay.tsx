import { Circle, Line, Rect } from 'react-konva';
import type { Point2D } from '../../core/canvas/coordinates';
import {
  getCornerPositions,
  getRotateHandlePosition,
  type RectBox,
} from './selectionGeometry';

export interface SelectionOverlayProps {
  bounds: RectBox | null;
  scale: number;
  marqueeRect: RectBox | null;
  lassoPoints: readonly Point2D[];
}

const ACCENT = '#1D5CD7';

export function SelectionOverlay({
  bounds,
  scale,
  marqueeRect,
  lassoPoints,
}: SelectionOverlayProps) {
  const safeScale = Math.max(0.1, scale);
  const strokeW = 2 / safeScale;
  const dash = [8 / safeScale, 6 / safeScale];
  const handleRadius = 9 / safeScale;
  const rotateOffset = 42 / safeScale;

  const flatLasso: number[] = [];
  for (const pt of lassoPoints) {
    flatLasso.push(pt.x, pt.y);
  }

  return (
    <>
      {bounds ? (
        <>
          <Rect
            x={bounds.x}
            y={bounds.y}
            width={bounds.width}
            height={bounds.height}
            stroke={ACCENT}
            strokeWidth={strokeW}
            dash={dash}
            fill="rgba(29, 92, 215, 0.06)"
            listening={false}
          />

          {/* Top rotation stem + handle */}
          {(() => {
            const topCenter = { x: bounds.x + bounds.width / 2, y: bounds.y };
            const rotPos = getRotateHandlePosition(bounds, rotateOffset);
            return (
              <>
                <Line
                  points={[topCenter.x, topCenter.y, rotPos.x, rotPos.y]}
                  stroke={ACCENT}
                  strokeWidth={strokeW}
                  listening={false}
                />
                <Circle
                  x={rotPos.x}
                  y={rotPos.y}
                  radius={handleRadius}
                  fill="#FFFFFF"
                  stroke={ACCENT}
                  strokeWidth={strokeW}
                  listening={false}
                />
              </>
            );
          })()}

          {/* Corner resize handles */}
          {Object.entries(getCornerPositions(bounds)).map(([key, pos]) => (
            <Circle
              key={key}
              x={pos.x}
              y={pos.y}
              radius={handleRadius}
              fill="#FFFFFF"
              stroke={ACCENT}
              strokeWidth={strokeW}
              listening={false}
            />
          ))}
        </>
      ) : null}

      {marqueeRect ? (
        <Rect
          x={marqueeRect.x}
          y={marqueeRect.y}
          width={marqueeRect.width}
          height={marqueeRect.height}
          stroke={ACCENT}
          strokeWidth={strokeW}
          dash={dash}
          fill="rgba(29, 92, 215, 0.1)"
          listening={false}
        />
      ) : null}

      {flatLasso.length >= 4 ? (
        <Line
          points={flatLasso}
          stroke={ACCENT}
          strokeWidth={strokeW}
          dash={dash}
          closed
          fill="rgba(29, 92, 215, 0.08)"
          listening={false}
        />
      ) : null}
    </>
  );
}
