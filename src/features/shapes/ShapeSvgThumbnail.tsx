import type { ShapeElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { buildAngleArcSvgPath, computeAngleGeometry } from './angleGeometry';
import { getHexagonPoints, getTrianglePoints } from './shapeDefaults';

export interface ShapeSvgThumbnailProps {
  element: ShapeElement;
  backgroundColor: string;
}

function toPairs(flat: readonly number[]): string {
  const out: string[] = [];
  for (let i = 0; i < flat.length - 1; i += 2) {
    out.push(`${flat[i]},${flat[i + 1]}`);
  }
  return out.join(' ');
}

export function ShapeSvgThumbnail({
  element,
  backgroundColor,
}: ShapeSvgThumbnailProps) {
  const color = resolveVisibleStrokeColor(element.color, backgroundColor);
  const w = element.width;
  const h = element.height;
  const sw = Math.max(6, element.strokeWidth);
  const transform = `translate(${element.x}, ${element.y}) rotate(${element.rotation}) scale(${element.scaleX}, ${element.scaleY})`;

  return (
    <g transform={transform} opacity={element.opacity}>
      {element.shape === 'line' ? (
        <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
      ) : null}
      {element.shape === 'arrow' ? (
        <>
          <line x1={0} y1={h / 2} x2={w - 16} y2={h / 2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          <polygon points={`${w},${h / 2} ${w - 28},${h / 2 - 16} ${w - 28},${h / 2 + 16}`} fill={color} />
        </>
      ) : null}
      {element.shape === 'rectangle' ? (
        <rect x={0} y={0} width={w} height={h} rx={6} fill="none" stroke={color} strokeWidth={sw} />
      ) : null}
      {element.shape === 'circle' ? (
        <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="none" stroke={color} strokeWidth={sw} />
      ) : null}
      {element.shape === 'triangle' ? (
        <polygon points={toPairs(getTrianglePoints(w, h))} fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      ) : null}
      {element.shape === 'polygon' ? (
        <polygon points={toPairs(getHexagonPoints(w, h))} fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      ) : null}
      {element.shape === 'angle' ? (() => {
        const g = computeAngleGeometry(element);
        const arcPath = buildAngleArcSvgPath(g);
        return (
          <>
            <line x1={g.vertex.x} y1={g.vertex.y} x2={g.arm1End.x} y2={g.arm1End.y} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <line x1={g.vertex.x} y1={g.vertex.y} x2={g.arm2End.x} y2={g.arm2End.y} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            {arcPath ? <path d={arcPath} fill="none" stroke={color} strokeWidth={Math.max(4, sw * 0.6)} /> : null}
          </>
        );
      })() : null}
      {element.shape === 'axes' ? (
        <>
          <line x1={12} y1={h / 2} x2={w - 12} y2={h / 2} stroke={color} strokeWidth={sw} />
          <line x1={w / 2} y1={h - 12} x2={w / 2} y2={12} stroke={color} strokeWidth={sw} />
        </>
      ) : null}
    </g>
  );
}
