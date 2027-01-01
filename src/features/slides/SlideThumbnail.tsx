import { memo, useId, useMemo } from 'react';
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
import { resolveTextBackdropColor } from '../text/textBackdrop';
import { TextSvgThumbnail } from '../text/TextSvgThumbnail';
import { getGridColors } from './gridBackground';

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
  const patternId = useId();
  const gridPattern = slide.background.pattern ?? 'none';
  const gridColors = getGridColors(slide.background.color);

  const items = useMemo<ThumbItem[]>(() => {
    return slide.elements.map((element) => {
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
      {gridPattern !== 'none' ? (
        <>
          <defs>
            {gridPattern === 'dot' ? (
              <pattern id={patternId} width={60} height={60} patternUnits="userSpaceOnUse">
                <circle cx={30} cy={30} r={5} fill={gridColors.major} />
              </pattern>
            ) : gridPattern === 'isometric' ? (
              <pattern id={patternId} width={110.85} height={64} patternUnits="userSpaceOnUse">
                <path
                  d="M 0 0 L 110.85 64 M 110.85 0 L 0 64 M 55.4 0 L 55.4 64"
                  fill="none"
                  stroke={gridColors.minor}
                  strokeWidth={2}
                />
              </pattern>
            ) : (
              <pattern
                id={patternId}
                width={gridPattern === 'graph' ? 120 : 60}
                height={gridPattern === 'graph' ? 120 : 60}
                patternUnits="userSpaceOnUse"
              >
                {gridPattern === 'graph' ? (
                  <path
                    d="M 24 0 V 120 M 48 0 V 120 M 72 0 V 120 M 96 0 V 120 M 0 24 H 120 M 0 48 H 120 M 0 72 H 120 M 0 96 H 120"
                    fill="none"
                    stroke={gridColors.minor}
                    strokeWidth={1.5}
                  />
                ) : null}
                <path
                  d={
                    gridPattern === 'graph'
                      ? 'M 120 0 L 0 0 0 120'
                      : 'M 60 0 L 0 0 0 60'
                  }
                  fill="none"
                  stroke={gridPattern === 'graph' ? gridColors.major : gridColors.minor}
                  strokeWidth={gridPattern === 'graph' ? 3 : 2}
                />
              </pattern>
            )}
          </defs>
          <rect
            x={0}
            y={0}
            width={slide.width}
            height={slide.height}
            fill={`url(#${patternId})`}
          />
        </>
      ) : null}
      {items.map((item) => {
        if (item.kind === 'image') {
          return <ImageSvgThumbnail key={item.id} element={item.element} />;
        }
        if (item.kind === 'text') {
          return (
            <TextSvgThumbnail
              key={item.id}
              element={item.element}
              backgroundColor={resolveTextBackdropColor(
                item.element,
                slide.elements,
                slide.background.color,
              )}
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
