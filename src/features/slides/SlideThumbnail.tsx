import { memo, useMemo } from 'react';
import { getStrokeOutline, outlineToSvgPath } from '../../core/canvas/strokeGeometry';
import { assertNever, type ShapeElement, type Slide } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { ShapeSvgThumbnail } from '../shapes/ShapeSvgThumbnail';

export interface SlideThumbnailProps {
  slide: Slide;
}

type ThumbItem =
  | {
      kind: 'stroke';
      id: string;
      d: string;
      fill: string;
      opacity: number;
    }
  | {
      kind: 'shape';
      id: string;
      element: ShapeElement;
    };

export const SlideThumbnail = memo(function SlideThumbnail({
  slide,
}: SlideThumbnailProps) {
  const items = useMemo<ThumbItem[]>(() => {
    return slide.elements.map((element) => {
      switch (element.type) {
        case 'stroke': {
          const hasPressure = element.points.some((pt) => pt.pressure !== 0.5);
          const outline = getStrokeOutline(element.points, element.width, {
            simulatePressure: !hasPressure,
            last: true,
          });
          return {
            kind: 'stroke',
            id: element.id,
            d: outlineToSvgPath(outline),
            fill: resolveVisibleStrokeColor(element.color, slide.background.color),
            opacity: element.opacity,
          };
        }
        case 'shape':
          return { kind: 'shape', id: element.id, element };
        default:
          return assertNever(element);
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
      {items.map((item) => {
        if (item.kind === 'stroke') {
          return item.d ? (
            <path key={item.id} d={item.d} fill={item.fill} opacity={item.opacity} />
          ) : null;
        }
        return (
          <ShapeSvgThumbnail
            key={item.id}
            element={item.element}
            backgroundColor={slide.background.color}
          />
        );
      })}
    </svg>
  );
});
