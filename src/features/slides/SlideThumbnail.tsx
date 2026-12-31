import { memo, useMemo } from 'react';
import { getStrokeOutline, outlineToSvgPath } from '../../core/canvas/strokeGeometry';
import {
  assertNever,
  type BoardImageElement,
  type ShapeElement,
  type Slide,
  type TextElement,
} from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { ImageSvgThumbnail } from '../images/ImageSvgThumbnail';
import { ShapeSvgThumbnail } from '../shapes/ShapeSvgThumbnail';
import { TextSvgThumbnail } from '../text/TextSvgThumbnail';

export interface SlideThumbnailProps {
  slide: Slide;
}

type ThumbItem =
  | {
      kind: 'image';
      id: string;
      element: BoardImageElement;
    }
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
    }
  | {
      kind: 'text';
      id: string;
      element: TextElement;
    };

export const SlideThumbnail = memo(function SlideThumbnail({
  slide,
}: SlideThumbnailProps) {
  const items = useMemo<ThumbItem[]>(() => {
    const ordered = [
      ...slide.elements.filter((el) => el.type === 'image'),
      ...slide.elements.filter((el) => el.type === 'shape'),
      ...slide.elements.filter((el) => el.type === 'text'),
      ...slide.elements.filter((el) => el.type === 'stroke'),
    ];
    return ordered.map((element) => {
      switch (element.type) {
        case 'image':
          return { kind: 'image', id: element.id, element };
        case 'text':
          return { kind: 'text', id: element.id, element };
        case 'stroke': {
          const hasPressure = element.points.some((pt) => pt.pressure !== 0.5);
          const outline = getStrokeOutline(element.points, element.width, {
            simulatePressure: !hasPressure,
            last: true,
            tool: element.tool,
          });
          return {
            kind: 'stroke',
            id: element.id,
            d: outlineToSvgPath(outline),
            fill: resolveVisibleStrokeColor(element.color, slide.background.color),
            opacity:
              element.tool === 'pencil'
                ? Math.min(1, element.opacity * 0.78)
                : element.opacity,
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
        if (item.kind === 'image') {
          return <ImageSvgThumbnail key={item.id} element={item.element} />;
        }
        if (item.kind === 'text') {
          return (
            <TextSvgThumbnail
              key={item.id}
              element={item.element}
              backgroundColor={slide.background.color}
            />
          );
        }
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
