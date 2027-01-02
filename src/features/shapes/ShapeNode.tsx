import { memo, useMemo } from 'react';
import { Arc, Arrow, Ellipse, Group, Line, Rect, Shape, Text } from 'react-konva';
import type { ShapeElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { computeAngleGeometry } from './angleGeometry';
import { buildShapeSpec, hexToRgba, isFillableShape } from './shapePaths';

export interface ShapeNodeProps {
  element: ShapeElement;
  backgroundColor: string;
}

export const ShapeNode = memo(function ShapeNode({
  element,
  backgroundColor,
}: ShapeNodeProps) {
  const color = resolveVisibleStrokeColor(element.color, backgroundColor);
  const resolvedFill =
    element.fillColor && isFillableShape(element.shape)
      ? hexToRgba(
          resolveVisibleStrokeColor(element.fillColor, backgroundColor),
          element.fillOpacity ?? 0.35,
        )
      : undefined;
  const w = element.width;
  const h = element.height;
  const sw = element.strokeWidth;
  const dash = [sw * 2.2, sw * 1.6];

  const spec = useMemo(
    () =>
      element.shape === 'angle'
        ? null
        : buildShapeSpec(element.shape, w, h, element.customPoints),
    [element.customPoints, element.shape, h, w],
  );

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
      {element.shape === 'angle' ? (() => {
        const g = computeAngleGeometry(element);
        return (
          <>
            <Line
              points={[g.vertex.x, g.vertex.y, g.arm1End.x, g.arm1End.y]}
              stroke={color}
              strokeWidth={sw}
              lineCap="round"
              listening={false}
            />
            <Line
              points={[g.vertex.x, g.vertex.y, g.arm2End.x, g.arm2End.y]}
              stroke={color}
              strokeWidth={sw}
              lineCap="round"
              listening={false}
            />
            {g.sweepDeg > 0.5 ? (
              <Arc
                x={g.vertex.x}
                y={g.vertex.y}
                innerRadius={g.arcRadius}
                outerRadius={g.arcRadius}
                angle={g.sweepDeg}
                rotation={-g.arm2Deg}
                stroke={color}
                strokeWidth={Math.max(0.75, sw * 0.55)}
                listening={false}
              />
            ) : null}
            {(() => {
              const labelSize = Math.max(4, Math.min(280, Math.min(w, h) * 0.082));
              const labelW = labelSize * 2.45;
              return (
                <Text
                  x={g.labelPos.x}
                  y={g.labelPos.y}
                  offsetX={labelW / 2}
                  offsetY={labelSize * 0.57}
                  width={labelW}
                  align="center"
                  rotation={-element.rotation}
                  text={`${Math.round(g.sweepDeg)}°`}
                  fontSize={labelSize}
                  fontStyle="bold"
                  fontFamily="Atkinson Hyperlegible, sans-serif"
                  fill={color}
                  listening={false}
                />
              );
            })()}
          </>
        );
      })() : null}

      {spec?.fillSilhouette && resolvedFill ? (
        <Shape
          fill={resolvedFill}
          listening={false}
          sceneFunc={(ctx, shape) => {
            const sil = spec.fillSilhouette;
            if (!sil) return;
            ctx.beginPath();
            ctx.moveTo(sil.start[0], sil.start[1]);
            for (const seg of sil.segments) {
              if (seg.kind === 'L') {
                ctx.lineTo(seg.x, seg.y);
              } else {
                ctx.quadraticCurveTo(seg.cx, seg.cy, seg.x, seg.y);
              }
            }
            ctx.closePath();
            ctx.fillShape(shape);
          }}
        />
      ) : null}

      {spec?.roundedRect ? (
        <Rect
          x={spec.roundedRect.x}
          y={spec.roundedRect.y}
          width={spec.roundedRect.w}
          height={spec.roundedRect.h}
          cornerRadius={spec.roundedRect.r}
          fill={resolvedFill}
          stroke={color}
          strokeWidth={sw}
          listening={false}
        />
      ) : null}

      {spec?.ellipses.map((e, i) => (
        <Ellipse
          key={`e-${i}`}
          x={e.cx}
          y={e.cy}
          radiusX={Math.max(1, e.rx)}
          radiusY={Math.max(1, e.ry)}
          fill={spec.fillSilhouette || e.dashed ? undefined : resolvedFill}
          stroke={color}
          strokeWidth={sw}
          dash={e.dashed ? dash : undefined}
          listening={false}
        />
      ))}

      {spec?.polylines.map((p, i) => (
        <Line
          key={`p-${i}`}
          points={p.points}
          closed={p.closed}
          fill={spec.fillSilhouette || !p.closed ? undefined : resolvedFill}
          stroke={color}
          strokeWidth={p.dashed ? Math.max(0.75, sw * 0.7) : sw}
          dash={p.dashed ? dash : undefined}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
      ))}

      {spec?.arrows.map((a, i) => (
        <Arrow
          key={`a-${i}`}
          points={a}
          stroke={color}
          fill={color}
          strokeWidth={Math.max(0.8, sw * 0.8)}
          pointerLength={Math.max(3, sw * 2)}
          pointerWidth={Math.max(2.5, sw * 1.8)}
          lineCap="round"
          listening={false}
        />
      ))}

      {spec?.curves.map((c, i) => (
        <Shape
          key={`c-${i}`}
          stroke={color}
          strokeWidth={c.dashed ? Math.max(0.75, sw * 0.7) : sw}
          dash={c.dashed ? dash : undefined}
          lineCap="round"
          listening={false}
          sceneFunc={(ctx, shape) => {
            ctx.beginPath();
            ctx.moveTo(c.points[0], c.points[1]);
            ctx.quadraticCurveTo(c.points[2], c.points[3], c.points[4], c.points[5]);
            ctx.strokeShape(shape);
          }}
        />
      ))}

      {spec?.labels.map((lbl, i) => {
        const labelScale = Math.max(0.2, Math.min(12, h / (element.shape === 'number-line' ? 110 : 360)));
        return (
          <Text
            key={`l-${i}`}
            x={lbl.x}
            y={lbl.y}
            text={lbl.text}
            fontSize={(lbl.size ?? 24) * labelScale}
            fontStyle="bold"
            fontFamily="Atkinson Hyperlegible, sans-serif"
            fill={color}
            listening={false}
          />
        );
      })}
    </Group>
  );
});
