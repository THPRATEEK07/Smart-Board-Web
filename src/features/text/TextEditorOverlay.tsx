import { useEffect, useRef, useState } from 'react';
import { slideToScreen, type ViewportState } from '../../core/canvas/coordinates';
import type { TextElement } from '../../core/model';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { ensureFontsForTextElement, resolveFontFamilyCss } from './fontCatalog';
import { TextFormatToolbar, type TextStylePatch } from './TextFormatToolbar';

export interface TextEditorOverlayProps {
  element: TextElement;
  viewport: ViewportState;
  backgroundColor: string;
  onStyleChange: (patch: TextStylePatch) => void;
  onCommit: (nextText: string, measuredWidth: number, measuredHeight: number) => void;
  onCancel: () => void;
}

export function TextEditorOverlay({
  element,
  viewport,
  backgroundColor,
  onStyleChange,
  onCommit,
  onCancel,
}: TextEditorOverlayProps) {
  const [value, setValue] = useState(element.text);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const committedRef = useRef(false);
  const allowBlurRef = useRef(false);

  useEffect(() => {
    void ensureFontsForTextElement({ fontFamily: element.fontFamily, text: value });
  }, [element.fontFamily, value]);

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
  const scaledFont = Math.max(12, element.fontSize * element.scaleY * viewport.scale);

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

  // Close & commit when clicking completely outside both editor and formatting toolbar.
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!allowBlurRef.current) return;
      const target = e.target as Node | null;
      if (target && wrapperRef.current?.contains(target)) return;
      finish();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  });

  const editorLeft = Math.max(8, Math.min(window.innerWidth - 200, topLeft.x));
  const editorTop = Math.max(188, Math.min(window.innerHeight - 120, topLeft.y));

  return (
    <div ref={wrapperRef}>
      <div
        className="fixed left-1/2 top-16 w-[min(36rem,calc(100vw-1rem))] -translate-x-1/2"
        style={{ zIndex: 'calc(var(--sb-z-dialog) + 1)' }}
      >
        <TextFormatToolbar
          fontSize={element.fontSize}
          fontFamily={element.fontFamily ?? 'atkinson'}
          color={element.color}
          bold={Boolean(element.bold)}
          italic={Boolean(element.italic)}
          underline={Boolean(element.underline)}
          align={element.align ?? 'left'}
          backgroundColor={backgroundColor}
          onChange={onStyleChange}
        />
      </div>

      <textarea
        ref={textareaRef}
        data-testid="text-editor-overlay"
        aria-label="Edit text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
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
          left: editorLeft,
          top: editorTop,
          width: Math.min(window.innerWidth - 24, scaledW + 16),
          minHeight: scaledH + 10,
          fontSize: scaledFont,
          fontFamily: resolveFontFamilyCss(element.fontFamily),
          fontWeight: element.bold ? 'bold' : 'normal',
          fontStyle: element.italic ? 'italic' : 'normal',
          textDecoration: element.underline ? 'underline' : 'none',
          color,
          backgroundColor: `${backgroundColor}E6`,
          textAlign: element.align ?? 'left',
          transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
          transformOrigin: 'top left',
          zIndex: 'var(--sb-z-dialog)',
        }}
      />
    </div>
  );
}
