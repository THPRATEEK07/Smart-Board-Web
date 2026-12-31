import type { ShapeElement, ShapeKind } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { buildAngleArcSvgPath, computeAngleGeometry } from './angleGeometry';
import { buildShapeSpec, hexToRgba, isFillableShape } from './shapePaths';

function toPairs(flat: readonly number[]): string {
  const out: string[] = [];
  for (let i = 0; i < flat.length - 1; i += 2) {
    out.push(`${flat[i]},${flat[i + 1]}`);
  }
  return out.join(' ');
}

export interface ShapeSvgPreviewProps {
  kind: ShapeKind;
  width: number;
  height: number;
  color: string;
  strokeWidth: number;
  fill?: string;
  customPoints?: readonly number[];
  angleElement?: ShapeElement;
}

export function ShapeSvgPreview({
  kind,
  width,
  height,
  color,
  strokeWidth,
  fill,
  customPoints,
  angleElement,
}: ShapeSvgPreviewProps) {
  const sw = Math.max(4, strokeWidth);
  const dash = `${sw * 2.1} ${sw * 1.6}`;
  const shapeFill = fill && isFillableShape(kind) ? fill : 'none';

  if (kind === 'angle') {
    const el: ShapeElement = angleElement ?? {
      id: 'preview',
      type: 'shape',
      shape: 'angle',
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      width,
      height,
      color,
      strokeWidth: sw,
      arm1AngleDeg: 0,
      arm2AngleDeg: 45,
      angleDeg: 45,
    };
    const g = computeAngleGeometry(el);
    const arcPath = buildAngleArcSvgPath(g);
    return (
      <>
        <line x1={g.vertex.x} y1={g.vertex.y} x2={g.arm1End.x} y2={g.arm1End.y} stroke={color} strokeWidth={sw} strokeLinecap="round" />
        <line x1={g.vertex.x} y1={g.vertex.y} x2={g.arm2End.x} y2={g.arm2End.y} stroke={color} strokeWidth={sw} strokeLinecap="round" />
        {arcPath ? <path d={arcPath} fill="none" stroke={color} strokeWidth={Math.max(3, sw * 0.6)} /> : null}
      </>
    );
  }

  const spec = buildShapeSpec(kind, width, height, customPoints);
  return (
    <>
      {spec.fillSilhouette && shapeFill !== 'none' ? (
        <path d={spec.fillSilhouette.svgPath} fill={shapeFill} stroke="none" />
      ) : null}

      {spec.roundedRect ? (
        <rect
          x={spec.roundedRect.x}
          y={spec.roundedRect.y}
          width={spec.roundedRect.w}
          height={spec.roundedRect.h}
          rx={spec.roundedRect.r}
          fill={shapeFill}
          stroke={color}
          strokeWidth={sw}
        />
      ) : null}

      {spec.ellipses.map((e, i) => (
        <ellipse
          key={`e-${i}`}
          cx={e.cx}
          cy={e.cy}
          rx={e.rx}
          ry={e.ry}
          fill={spec.fillSilhouette || e.dashed ? 'none' : shapeFill}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={e.dashed ? dash : undefined}
        />
      ))}

      {spec.polylines.map((p, i) =>
        p.closed ? (
          <polygon
            key={`p-${i}`}
            points={toPairs(p.points)}
            fill={spec.fillSilhouette ? 'none' : shapeFill}
            stroke={color}
            strokeWidth={sw}
            strokeLinejoin="round"
            strokeDasharray={p.dashed ? dash : undefined}
          />
        ) : (
          <polyline
            key={`p-${i}`}
            points={toPairs(p.points)}
            fill="none"
            stroke={color}
            strokeWidth={p.dashed ? Math.max(3, sw * 0.7) : sw}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={p.dashed ? dash : undefined}
          />
        ),
      )}

      {spec.arrows.map(([x1, y1, x2, y2], i) => {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const head = Math.max(18, sw * 2.1);
        const ax1 = x2 - head * Math.cos(angle - Math.PI / 6);
        const ay1 = y2 - head * Math.sin(angle - Math.PI / 6);
        const ax2 = x2 - head * Math.cos(angle + Math.PI / 6);
        const ay2 = y2 - head * Math.sin(angle + Math.PI / 6);
        return (
          <g key={`a-${i}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <polygon points={`${x2},${y2} ${ax1},${ay1} ${ax2},${ay2}`} fill={color} />
          </g>
        );
      })}

      {spec.curves.map((c, i) => (
        <path
          key={`c-${i}`}
          d={`M ${c.points[0]} ${c.points[1]} Q ${c.points[2]} ${c.points[3]} ${c.points[4]} ${c.points[5]}`}
          fill="none"
          stroke={color}
          strokeWidth={c.dashed ? Math.max(3, sw * 0.7) : sw}
          strokeLinecap="round"
          strokeDasharray={c.dashed ? dash : undefined}
        />
      ))}
    </>
  );
}

export interface ShapeSvgThumbnailProps {
  element: ShapeElement;
  backgroundColor: string;
}

export function ShapeSvgThumbnail({
  element,
  backgroundColor,
}: ShapeSvgThumbnailProps) {
  const color = resolveVisibleStrokeColor(element.color, backgroundColor);
  const resolvedFill =
    element.fillColor && isFillableShape(element.shape)
      ? hexToRgba(
          resolveVisibleStrokeColor(element.fillColor, backgroundColor),
          element.fillOpacity ?? 0.35,
        )
      : undefined;
  const transform = `translate(${element.x}, ${element.y}) rotate(${element.rotation}) scale(${element.scaleX}, ${element.scaleY})`;
  return (
    <g transform={transform} opacity={element.opacity}>
      <ShapeSvgPreview
        kind={element.shape}
        width={element.width}
        height={element.height}
        color={color}
        strokeWidth={Math.max(6, element.strokeWidth)}
        fill={resolvedFill}
        customPoints={element.customPoints}
        angleElement={element}
      />
    </g>
  );
}
