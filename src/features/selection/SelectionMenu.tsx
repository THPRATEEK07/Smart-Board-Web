import { Ban, ClipboardPaste, Copy, CopyPlus, Crop, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { slideToScreen, type ViewportState } from '../../core/canvas/coordinates';
import { cn } from '../../shared/utils/cn';
import { ShapeFillPicker } from '../shapes/ShapeFillPicker';
import type { RectBox } from './selectionGeometry';

export interface SelectionFillProps {
  fillColor: string | null;
  fillOpacity: number;
  onChangeColor: (color: string | null) => void;
  onChangeOpacity: (opacity: number) => void;
}

export interface SelectionMenuProps {
  bounds: RectBox;
  viewport: ViewportState;
  hasClipboard: boolean;
  readOnly?: boolean;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCrop?: () => void;
  onEditText?: () => void;
  fillProps?: SelectionFillProps;
}

export function SelectionMenu({
  bounds,
  viewport,
  hasClipboard,
  readOnly = false,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onCrop,
  onEditText,
  fillProps,
}: SelectionMenuProps) {
  const [fillOpen, setFillOpen] = useState(false);
  const rightTop = slideToScreen(
    { x: bounds.x + bounds.width, y: bounds.y },
    viewport,
  );
  const topCenter = slideToScreen(
    { x: bounds.x + bounds.width / 2, y: bounds.y },
    viewport,
  );
  const bottomCenter = slideToScreen(
    { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    viewport,
  );

  // Position cleanly beside the selection, or well above/below on narrow screens
  // so it never blocks the move/resize/rotate handles.
  const showCrop = Boolean(onCrop);
  const showFill = Boolean(fillProps);
  const maxW = typeof window !== 'undefined' ? window.innerWidth - 16 : 1200;
  const menuW = Math.min(maxW, showCrop || showFill ? 372 : 300);
  const maxH = typeof window !== 'undefined' ? window.innerHeight - 160 : 720;

  let left = rightTop.x + 16;
  let top = rightTop.y;
  if (left + menuW > maxW) {
    left = Math.max(8, Math.min(maxW - menuW, bottomCenter.x - menuW / 2));
    // Prefer above the rotate handle when there is room; otherwise safely below.
    top = topCenter.y > 170 ? topCenter.y - 108 : bottomCenter.y + 32;
  }
  top = Math.max(64, Math.min(maxH, top));

  const btn = cn(
    'inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-2 text-sm font-bold',
    'text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  );

  return (
    <div
      className="fixed flex max-w-[calc(100vw-1rem)] flex-col items-start gap-1.5"
      style={{ left, top, zIndex: 15 }}
    >
      <div
        role="toolbar"
        aria-label="Selection actions"
        data-testid="selection-menu"
        className="flex flex-wrap items-center justify-center gap-0.5 rounded-lg border border-border bg-surface p-1 shadow-lg"
      >
        {fillProps ? (
          <button
            type="button"
            aria-label="Fill"
            aria-expanded={fillOpen}
            disabled={readOnly}
            onClick={() => setFillOpen((open) => !open)}
            className={cn(btn, fillOpen && 'bg-accent-soft text-accent')}
          >
            {fillProps.fillColor ? (
              <span
                className="h-4 w-4 rounded-full border border-border-strong"
                style={{
                  backgroundColor: fillProps.fillColor,
                  opacity: Math.max(0.25, fillProps.fillOpacity),
                }}
                aria-hidden="true"
              />
            ) : (
              <Ban className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            )}
            <span>Fill</span>
          </button>
        ) : null}
        {onEditText ? (
          <button
            type="button"
            aria-label="Edit text"
            disabled={readOnly}
            onClick={onEditText}
            className={btn}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Edit</span>
          </button>
        ) : null}
        {onCrop ? (
          <button
            type="button"
            aria-label="Crop"
            disabled={readOnly}
            onClick={onCrop}
            className={btn}
          >
            <Crop className="h-4 w-4" aria-hidden="true" />
            <span>Crop</span>
          </button>
        ) : null}
        <button type="button" aria-label="Copy" onClick={onCopy} className={btn}>
          <Copy className="h-4 w-4" aria-hidden="true" />
          <span>Copy</span>
        </button>
        <button
          type="button"
          aria-label="Paste"
          disabled={readOnly || !hasClipboard}
          onClick={onPaste}
          className={btn}
        >
          <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
          <span>Paste</span>
        </button>
        <button
          type="button"
          aria-label="Duplicate"
          disabled={readOnly}
          onClick={onDuplicate}
          className={btn}
        >
          <CopyPlus className="h-4 w-4" aria-hidden="true" />
          <span>Duplicate</span>
        </button>
        <button
          type="button"
          aria-label="Delete"
          disabled={readOnly}
          onClick={onDelete}
          className={cn(btn, 'text-danger hover:bg-danger-soft')}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>

      {fillProps && fillOpen && !readOnly ? (
        <div
          role="dialog"
          aria-label="Shape fill options"
          data-testid="selection-fill-popover"
          className="w-[min(22rem,calc(100vw-1rem))] rounded-lg border border-border bg-surface p-3 shadow-lg"
        >
          <ShapeFillPicker
            compact
            fillColor={fillProps.fillColor}
            fillOpacity={fillProps.fillOpacity}
            onChangeColor={fillProps.onChangeColor}
            onChangeOpacity={fillProps.onChangeOpacity}
          />
        </div>
      ) : null}
    </div>
  );
}
