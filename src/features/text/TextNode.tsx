import { memo } from 'react';
import { Text as KonvaText } from 'react-konva';
import type { TextElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';

export const BOARD_FONT_FAMILY =
  "'Atkinson Hyperlegible', 'Noto Sans Devanagari', 'Nirmala UI', 'Kohinoor Devanagari', system-ui, sans-serif";

export interface TextNodeProps {
  element: TextElement;
  backgroundColor: string;
}

export const TextNode = memo(function TextNode({ element, backgroundColor }: TextNodeProps) {
  const fill = resolveVisibleStrokeColor(element.color, backgroundColor);

  return (
    <KonvaText
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      scaleX={element.scaleX}
      scaleY={element.scaleY}
      width={element.width}
      height={element.height}
      text={element.text}
      fontSize={element.fontSize}
      fontFamily={BOARD_FONT_FAMILY}
      lineHeight={1.35}
      align={element.align ?? 'left'}
      fill={fill}
      opacity={element.opacity}
      listening={false}
    />
  );
});
