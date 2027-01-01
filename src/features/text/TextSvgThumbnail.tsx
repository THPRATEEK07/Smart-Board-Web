import type { TextElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { resolveFontFamilyCss } from './fontCatalog';
import { wrapTextLines } from './measureTextBounds';

export interface TextSvgThumbnailProps {
  element: TextElement;
  backgroundColor: string;
}

export function TextSvgThumbnail({ element, backgroundColor }: TextSvgThumbnailProps) {
  const fill = resolveVisibleStrokeColor(element.color, backgroundColor);
  const transform = `translate(${element.x}, ${element.y}) rotate(${element.rotation}) scale(${element.scaleX}, ${element.scaleY})`;
  const lines = wrapTextLines(
    element.text,
    element.width,
    element.fontSize,
    element.fontFamily,
    element.bold,
  );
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
        fontFamily={resolveFontFamilyCss(element.fontFamily)}
        fontWeight={element.bold ? 'bold' : 'normal'}
        fontStyle={element.italic ? 'italic' : 'normal'}
        textDecoration={element.underline ? 'underline' : undefined}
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
