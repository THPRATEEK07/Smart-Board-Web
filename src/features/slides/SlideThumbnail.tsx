import { memo, useMemo } from 'react';
import { getStrokeOutline, outlineToSvgPath } from '../../core/canvas/strokeGeometry';
import { assertNever, type Slide } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';

export interface SlideThumbnailProps {
  slide: Slide;
}

export const SlideThumbnail = memo(function SlideThumbnail({
  slide,
}: SlideThumbnailProps) {
  const paths = useMemo(() => {
    return slide.elements.map((element) => {
      switch (element.type) {
        case 'stroke': {
          const hasPressure = element.points.some((pt) => pt.pressure !== 0.5);
          const outline = getStrokeOutline(element.points, element.width, {
            simulatePressure: !hasPressure,
            last: true,
          });
          return {
            id: element.id,
            d: outlineToSvgPath(outline),
            fill: resolveVisibleStrokeColor(element.color, slide.background.color),
            opacity: element.opacity,
          };
        }
        default:
          return assertNever(element.type);
      }
    });
  }, [slide.background.color, slide.elements]);

  return (
    <svg
      viewBox={`0 0 ${slide.width} ${slide.height}`}
      className="block aspect-video w-full rounded-sm border border-border"
      style={{ backgroundColor: slide.background.color }}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      {paths.map((item) =>
        item.d ? (
          <path key={item.id} d={item.d} fill={item.fill} opacity={item.opacity} />
        ) : null,
      )}
    </svg>
  );
});
