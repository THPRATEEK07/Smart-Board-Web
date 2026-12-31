import { memo } from 'react';
import { Arc, Arrow, Ellipse, Group, Line, Rect, Text } from 'react-konva';
import type { ShapeElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import {
  getAngleRayEnd,
  getHexagonPoints,
  getTrianglePoints,
} from './shapeDefaults';

export interface ShapeNodeProps {
  element: ShapeElement;
  backgroundColor: string;
}

export const ShapeNode = memo(function ShapeNode({
  element,
  backgroundColor,
}: ShapeNodeProps) {
  const color = resolveVisibleStrokeColor(element.color, backgroundColor);
  const w = element.width;
  const h = element.height;
  const sw = element.strokeWidth;

  return (
    <Group
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      scaleX={element.scaleX}
      scaleY={element.scaleY}
      opacity={element.opacity}
      listening={false}
    >
      {element.shape === 'line' ? (
        <Line
          points={[0, h / 2, w, h / 2]}
          stroke={color}
          strokeWidth={sw}
          lineCap="round"
          listening={false}
        />
      ) : null}

      {element.shape === 'arrow' ? (
        <Arrow
          points={[0, h / 2, w - 6, h / 2]}
          stroke={color}
          fill={color}
          strokeWidth={sw}
          pointerLength={Math.max(18, sw * 2.2)}
          pointerWidth={Math.max(16, sw * 2)}
          lineCap="round"
          listening={false}
        />
      ) : null}

      {element.shape === 'rectangle' ? (
        <Rect
          x={0}
          y={0}
          width={w}
          height={h}
          stroke={color}
          strokeWidth={sw}
          cornerRadius={6}
          listening={false}
        />
      ) : null}

      {element.shape === 'circle' ? (
        <Ellipse
          x={w / 2}
          y={h / 2}
          radiusX={Math.max(1, w / 2)}
          radiusY={Math.max(1, h / 2)}
          stroke={color}
          strokeWidth={sw}
          listening={false}
        />
      ) : null}

      {element.shape === 'triangle' ? (
        <Line
          points={getTrianglePoints(w, h)}
          stroke={color}
          strokeWidth={sw}
          closed
          lineJoin="round"
          listening={false}
        />
      ) : null}

      {element.shape === 'polygon' ? (
        <Line
          points={getHexagonPoints(w, h)}
          stroke={color}
          strokeWidth={sw}
          closed
          lineJoin="round"
          listening={false}
        />
      ) : null}

      {element.shape === 'angle' ? (() => {
        const deg = element.angleDeg ?? 45;
        const vertex = { x: 24, y: h - 24 };
        const rayLen = Math.min(w - 40, h - 10) * 1.15;
        const end = getAngleRayEnd(vertex, Math.min(rayLen, w - 36), deg);
        const arcRadius = Math.min(72, Math.max(36, Math.min(w, h) * 0.34));
        return (
          <>
            <Line
              points={[vertex.x, vertex.y, w - 8, vertex.y]}
              stroke={color}
              strokeWidth={sw}
              lineCap="round"
              listening={false}
            />
            <Line
              points={[vertex.x, vertex.y, end.x, Math.max(8, end.y)]}
              stroke={color}
              strokeWidth={sw}
              lineCap="round"
              listening={false}
            />
            <Arc
              x={vertex.x}
              y={vertex.y}
              innerRadius={arcRadius}
              outerRadius={arcRadius}
              angle={deg}
              rotation={-deg}
              stroke={color}
              strokeWidth={Math.max(3, sw * 0.55)}
              listening={false}
            />
            <Text
              x={vertex.x + arcRadius + 10}
              y={vertex.y - 34}
              text={`${Math.round(deg)}°`}
              fontSize={28}
              fontStyle="bold"
              fontFamily="Atkinson Hyperlegible, sans-serif"
              fill={color}
              listening={false}
            />
          </>
        );
      })() : null}

      {element.shape === 'axes' ? (() => {
        const cx = w / 2;
        const cy = h / 2;
        const tickLen = 10;
        const xTicks = [-0.36, -0.18, 0.18, 0.36];
        const yTicks = [-0.34, -0.17, 0.17, 0.34];
        const axisSw = Math.max(4, sw * 0.75);
        return (
          <>
            <Arrow
              points={[12, cy, w - 12, cy]}
              stroke={color}
              fill={color}
              strokeWidth={axisSw}
              pointerLength={16}
              pointerWidth={14}
              listening={false}
            />
            <Arrow
              points={[cx, h - 12, cx, 12]}
              stroke={color}
              fill={color}
              strokeWidth={axisSw}
              pointerLength={16}
              pointerWidth={14}
              listening={false}
            />
            {xTicks.map((t) => (
              <Line
                key={`x-${t}`}
                points={[cx + t * w, cy - tickLen, cx + t * w, cy + tickLen]}
                stroke={color}
                strokeWidth={Math.max(3, axisSw * 0.7)}
                listening={false}
              />
            ))}
            {yTicks.map((t) => (
              <Line
                key={`y-${t}`}
                points={[cx - tickLen, cy + t * h, cx + tickLen, cy + t * h]}
                stroke={color}
                strokeWidth={Math.max(3, axisSw * 0.7)}
                listening={false}
              />
            ))}
            <Text
              x={w - 30}
              y={cy + 12}
              text="x"
              fontSize={28}
              fontStyle="bold"
              fontFamily="Atkinson Hyperlegible, sans-serif"
              fill={color}
              listening={false}
            />
            <Text
              x={cx + 14}
              y={8}
              text="y"
              fontSize={28}
              fontStyle="bold"
              fontFamily="Atkinson Hyperlegible, sans-serif"
              fill={color}
              listening={false}
            />
          </>
        );
      })() : null}
    </Group>
  );
});
