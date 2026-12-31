import type { TextElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { BOARD_FONT_FAMILY } from './TextNode';

export interface TextSvgThumbnailProps {
  element: TextElement;
  backgroundColor: string;
}

export function TextSvgThumbnail({ element, backgroundColor }: TextSvgThumbnailProps) {
  const fill = resolveVisibleStrokeColor(element.color, backgroundColor);
  const transform = `translate(${element.x}, ${element.y}) rotate(${element.rotation}) scale(${element.scaleX}, ${element.scaleY})`;
  const lines = element.text.split(/\r?\n/);
  const lineH = element.fontSize * 1.35;
  const anchor =
    element.align === 'center' ? 'middle' : element.align === 'right' ? 'end' : 'start';
  const textX =
    element.align === 'center'
      ? element.width / 2
      : element.align === 'right'
        ? element.width
        : 0;

  return (
    <g transform={transform} opacity={element.opacity}>
      <text
        x={textX}
        y={element.fontSize}
        fill={fill}
        fontSize={element.fontSize}
        fontFamily={BOARD_FONT_FAMILY}
        textAnchor={anchor}
      >
        {lines.map((line, idx) => (
          <tspan key={idx} x={textX} dy={idx === 0 ? 0 : lineH}>
            {line || ' '}
          </tspan>
        ))}
      </text>
    </g>
  );
}
