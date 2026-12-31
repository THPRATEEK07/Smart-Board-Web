import { Circle, Line, Rect, Text } from 'react-konva';
import type { Point2D } from '../../core/canvas/coordinates';
import type { ShapeElement } from '../../core/model';
import { computeAngleGeometry } from '../shapes/angleGeometry';
import {
  getCornerPositions,
  getRotateHandlePosition,
  transformLocalToWorld,
  type RectBox,
} from './selectionGeometry';

export interface SelectionOverlayProps {
  bounds: RectBox | null;
  scale: number;
  isLocked?: boolean;
  selectedAngle?: ShapeElement | null;
  marqueeRect: RectBox | null;
  lassoPoints: readonly Point2D[];
  polygonDraftPoints?: readonly Point2D[];
}

const ACCENT = '#1D5CD7';
const LOCK_COLOR = '#92400E';

export function SelectionOverlay({
  bounds,
  scale,
  isLocked = false,
  selectedAngle,
  marqueeRect,
  lassoPoints,
  polygonDraftPoints = [],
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
  const flatPoly: number[] = [];
  for (const pt of polygonDraftPoints) {
    flatPoly.push(pt.x, pt.y);
  }
  const strokeColor = isLocked ? LOCK_COLOR : ACCENT;

  return (
    <>
      {bounds ? (
        <>
          <Rect
            x={bounds.x}
            y={bounds.y}
            width={bounds.width}
            height={bounds.height}
            stroke={strokeColor}
            strokeWidth={strokeW}
            dash={dash}
            fill={isLocked ? 'rgba(146, 64, 14, 0.06)' : 'rgba(29, 92, 215, 0.06)'}
            listening={false}
          />

          {isLocked ? (
            <Text
              x={bounds.x + 6 / safeScale}
              y={bounds.y - 24 / safeScale}
              text="Locked"
              fontSize={14 / safeScale}
              fontStyle="bold"
              fontFamily="Atkinson Hyperlegible, sans-serif"
              fill={LOCK_COLOR}
              listening={false}
            />
          ) : (
            <>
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

              {/* Draggable angle arm handles (when a single angle shape is selected) */}
              {selectedAngle
                ? (() => {
                    const g = computeAngleGeometry(selectedAngle);
                    const h1 = transformLocalToWorld(g.arm1End, selectedAngle);
                    const h2 = transformLocalToWorld(g.arm2End, selectedAngle);
                    return (
                      <>
                        <Circle
                          x={h1.x}
                          y={h1.y}
                          radius={handleRadius * 1.15}
                          fill="#E8F0FE"
                          stroke={ACCENT}
                          strokeWidth={strokeW * 1.25}
                          listening={false}
                        />
                        <Circle
                          x={h2.x}
                          y={h2.y}
                          radius={handleRadius * 1.15}
                          fill="#E8F0FE"
                          stroke={ACCENT}
                          strokeWidth={strokeW * 1.25}
                          listening={false}
                        />
                      </>
                    );
                  })()
                : null}
            </>
          )}
        </>
      ) : null}

      {flatPoly.length >= 2 ? (
        <>
          <Line
            points={flatPoly}
            stroke={ACCENT}
            strokeWidth={strokeW * 1.2}
            dash={dash}
            closed={polygonDraftPoints.length >= 3}
            fill={polygonDraftPoints.length >= 3 ? 'rgba(29, 92, 215, 0.08)' : undefined}
            listening={false}
          />
          {polygonDraftPoints.map((pt, i) => (
            <Circle
              key={`vp-${i}`}
              x={pt.x}
              y={pt.y}
              radius={i === 0 && polygonDraftPoints.length >= 3 ? handleRadius * 1.3 : handleRadius * 0.85}
              fill={i === 0 ? ACCENT : '#FFFFFF'}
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
