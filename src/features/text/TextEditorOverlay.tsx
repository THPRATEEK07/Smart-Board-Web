import { useEffect, useRef, useState } from 'react';
import { slideToScreen, type ViewportState } from '../../core/canvas/coordinates';
import type { TextElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { BOARD_FONT_FAMILY } from './TextNode';

export interface TextEditorOverlayProps {
  element: TextElement;
  viewport: ViewportState;
  backgroundColor: string;
  onCommit: (nextText: string, measuredWidth: number, measuredHeight: number) => void;
  onCancel: () => void;
}

export function TextEditorOverlay({
  element,
  viewport,
  backgroundColor,
  onCommit,
  onCancel,
}: TextEditorOverlayProps) {
  const [value, setValue] = useState(element.text);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const committedRef = useRef(false);
  const allowBlurRef = useRef(false);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const focusTimer = window.requestAnimationFrame(() => {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    });
    const blurTimer = window.setTimeout(() => {
      allowBlurRef.current = true;
    }, 200);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.clearTimeout(blurTimer);
    };
  }, []);

  const topLeft = slideToScreen({ x: element.x, y: element.y }, viewport);
  const color = resolveVisibleStrokeColor(element.color, backgroundColor);
  const scaledW = Math.max(180, element.width * element.scaleX * viewport.scale);
  const scaledH = Math.max(60, element.height * element.scaleY * viewport.scale);
  const scaledFont = Math.max(16, element.fontSize * element.scaleY * viewport.scale);

  const finish = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    const node = textareaRef.current;
    const scrollW = node ? node.scrollWidth / (viewport.scale * element.scaleX || 1) : element.width;
    const scrollH = node ? node.scrollHeight / (viewport.scale * element.scaleY || 1) : element.height;
    onCommit(
      value,
      Math.max(element.width, Math.ceil(scrollW + 12)),
      Math.max(element.fontSize * 1.6, Math.ceil(scrollH + 8)),
    );
  };

  return (
    <textarea
      ref={textareaRef}
      data-testid="text-editor-overlay"
      aria-label="Edit text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => {
        if (allowBlurRef.current) finish();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          committedRef.current = true;
          onCancel();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          finish();
        }
      }}
      placeholder="Type text here…"
      className="fixed resize overflow-hidden rounded-sm border-2 border-accent bg-transparent p-1 leading-[1.35] shadow-sm outline-none"
      style={{
        left: Math.max(8, Math.min(window.innerWidth - 200, topLeft.x)),
        top: Math.max(64, Math.min(window.innerHeight - 120, topLeft.y)),
        width: Math.min(window.innerWidth - 24, scaledW + 16),
        minHeight: scaledH + 10,
        fontSize: scaledFont,
        fontFamily: BOARD_FONT_FAMILY,
        color,
        backgroundColor: `${backgroundColor}E6`,
        textAlign: element.align ?? 'left',
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        transformOrigin: 'top left',
        zIndex: 'var(--sb-z-dialog)',
      }}
    />
  );
}
