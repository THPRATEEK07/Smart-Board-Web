import type Konva from 'konva';
import { memo, useEffect, useRef } from 'react';
import { Text as KonvaText } from 'react-konva';
import type { TextElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import {
  DEFAULT_FONT_FAMILY_CSS,
  ensureFontsForTextElement,
  resolveFontFamilyCss,
  resolveFontStyleString,
} from './fontCatalog';

export const BOARD_FONT_FAMILY = DEFAULT_FONT_FAMILY_CSS;

export interface TextNodeProps {
  element: TextElement;
  backgroundColor: string;
}

export const TextNode = memo(function TextNode({ element, backgroundColor }: TextNodeProps) {
  const ref = useRef<Konva.Text | null>(null);
  const fill = resolveVisibleStrokeColor(element.color, backgroundColor);
  const fontFamily = resolveFontFamilyCss(element.fontFamily);
  const fontStyle = resolveFontStyleString(element.bold, element.italic);

  useEffect(() => {
    let active = true;
    void ensureFontsForTextElement(element).then(() => {
      if (!active) return;
      const node = ref.current;
      if (node) {
        node.fontFamily(resolveFontFamilyCss(element.fontFamily));
        node.getLayer()?.batchDraw();
      }
    });
    return () => {
      active = false;
    };
  }, [element]);

  return (
    <KonvaText
      ref={ref}
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      scaleX={element.scaleX}
      scaleY={element.scaleY}
      width={element.width}
      height={element.height}
      text={element.text}
      fontSize={element.fontSize}
      fontFamily={fontFamily}
      fontStyle={fontStyle}
      textDecoration={element.underline ? 'underline' : ''}
      lineHeight={1.35}
      align={element.align ?? 'left'}
      fill={fill}
      opacity={element.opacity}
      listening={false}
    />
  );
});
