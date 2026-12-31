import { Check, ClipboardPaste, Lasso, SquareDashed, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { commitSlideElementsChange } from '../../core/history/historyStore';
import { useDocumentStore, useToolStore } from '../../core/store';
import { useClipboardStore } from '../selection/clipboardStore';
import {
  getContrastRatio,
  getReadableDefaultInk,
  getVisibleInkSwatches,
  isDarkColor,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../../shared/tokens/contrast';
import { BOARD_BACKGROUNDS, THICKNESS_PRESETS } from '../../shared/tokens/palette';
import { Button } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';

export type ToolPopupKind = 'pen' | 'eraser' | 'select';

export interface ToolOptionsPopupProps {
  kind: ToolPopupKind;
  slideId: string;
  backgroundColor: string;
  elementCount: number;
  readOnly?: boolean;
  onPaste?: () => void;
  onClose: () => void;
}

/**
 * Compact floating popup of options for Pen or Eraser above the control bar.
 * Picking an option or tapping outside closes the popup immediately.
 */
export function ToolOptionsPopup({
  kind,
  slideId,
  backgroundColor,
  elementCount,
  readOnly = false,
  onPaste,
  onClose,
}: ToolOptionsPopupProps) {
  const popupRef = useRef<HTMLDivElement | null>(null);
  const color = useToolStore((state) => state.color);
  const strokeWidth = useToolStore((state) => state.strokeWidth);
  const selectionMode = useToolStore((state) => state.selectionMode);
  const setColor = useToolStore((state) => state.setColor);
  const setStrokeWidth = useToolStore((state) => state.setStrokeWidth);
  const setSelectionMode = useToolStore((state) => state.setSelectionMode);
  const setSlideBackground = useDocumentStore((state) => state.setSlideBackground);
  const hasClipboard = useClipboardStore((state) => state.elements.length > 0);

  useEffect(() => {
    const handleOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && popupRef.current?.contains(target)) {
        return;
      }
      if (
        target instanceof Element &&
        target.closest('[data-testid="floating-control-bar"]')
      ) {
        return;
      }
      onClose();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const visibleSwatches = getVisibleInkSwatches(backgroundColor);

  const handleBackgroundChange = (nextBg: string) => {
    setSlideBackground(slideId, nextBg);
    if (getContrastRatio(color, nextBg) < MIN_VISIBLE_CONTRAST_RATIO) {
      setColor(getReadableDefaultInk(nextBg));
    }
    onClose();
  };

  const handleClearPage = () => {
    commitSlideElementsChange(slideId, (draft) => {
      draft.length = 0;
    });
    onClose();
  };

  return (
    <div
      ref={popupRef}
      role="dialog"
      aria-label={
        kind === 'pen'
          ? 'Pen options'
          : kind === 'eraser'
            ? 'Eraser options'
            : 'Select options'
      }
      data-testid="tool-options-popup"
      className="w-72 max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-surface p-3 shadow-lg"
      style={{ zIndex: 'var(--sb-z-sheet)' }}
    >
      {kind === 'pen' ? (
        <div className="flex flex-col gap-3">
          <div>
            <p className="m-0 mb-1.5 text-sm font-bold text-ink">Ink colour</p>
            <div className="grid grid-cols-4 gap-2">
              {visibleSwatches.map((swatch) => {
                const selected = color.toLowerCase() === swatch.hex.toLowerCase();
                const checkColor = isDarkColor(swatch.hex) ? '#FFFFFF' : '#1B2028';
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-label={swatch.label}
                    aria-pressed={selected}
                    disabled={readOnly}
                    onClick={() => {
                      setColor(swatch.hex);
                      onClose();
                    }}
                    className={cn(
                      'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md border-2',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                      selected
                        ? 'border-accent ring-2 ring-accent'
                        : 'border-border-strong hover:border-ink',
                    )}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {selected ? (
                      <Check
                        className="h-5 w-5"
                        style={{ color: checkColor }}
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="m-0 mb-1.5 text-sm font-bold text-ink">Thickness</p>
            <div className="grid grid-cols-3 gap-1.5">
              {THICKNESS_PRESETS.map((preset) => {
                const selected = strokeWidth === preset.width;
                const dotSize = Math.round(preset.width * 0.6 + 4);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={readOnly}
                    onClick={() => {
                      setStrokeWidth(preset.width);
                      onClose();
                    }}
                    className={cn(
                      'flex min-h-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 px-1 py-1 text-sm',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                      selected
                        ? 'border-accent bg-accent-soft font-bold text-accent'
                        : 'border-border bg-surface text-ink hover:bg-surface-hover',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="rounded-full bg-current"
                      style={{ width: dotSize, height: dotSize }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="m-0 mb-1.5 text-sm font-bold text-ink">Page colour</p>
            <div className="grid grid-cols-3 gap-1.5">
              {BOARD_BACKGROUNDS.map((bg) => {
                const selected = backgroundColor.toLowerCase() === bg.hex.toLowerCase();
                return (
                  <button
                    key={bg.id}
                    type="button"
                    aria-label={`${bg.label} page`}
                    aria-pressed={selected}
                    disabled={readOnly}
                    onClick={() => handleBackgroundChange(bg.hex)}
                    className={cn(
                      'flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 px-2 text-sm',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                      selected
                        ? 'border-accent bg-accent-soft font-bold text-accent'
                        : 'border-border bg-surface text-ink hover:bg-surface-hover',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 rounded-sm border border-border-strong"
                      style={{ backgroundColor: bg.hex }}
                    />
                    <span>{bg.id === 'green' ? 'Green' : bg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : kind === 'eraser' ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-ink-muted">
            Drag across any stroke to remove it. Tap Undo if you change your mind.
          </p>
          <Button
            variant="secondary"
            disabled={readOnly || elementCount === 0}
            onClick={handleClearPage}
            className="w-full"
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            <span>Clear page</span>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={selectionMode === 'box'}
              onClick={() => {
                setSelectionMode('box');
                onClose();
              }}
              className={cn(
                'flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 px-2 text-sm',
                selectionMode === 'box'
                  ? 'border-accent bg-accent-soft font-bold text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              <SquareDashed className="h-4 w-4" aria-hidden="true" />
              <span>Box</span>
            </button>
            <button
              type="button"
              aria-pressed={selectionMode === 'lasso'}
              onClick={() => {
                setSelectionMode('lasso');
                onClose();
              }}
              className={cn(
                'flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 px-2 text-sm',
                selectionMode === 'lasso'
                  ? 'border-accent bg-accent-soft font-bold text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              <Lasso className="h-4 w-4" aria-hidden="true" />
              <span>Lasso</span>
            </button>
          </div>
          <Button
            variant="secondary"
            disabled={readOnly || !hasClipboard}
            onClick={() => {
              onPaste?.();
              onClose();
            }}
            className="w-full"
          >
            <ClipboardPaste className="h-5 w-5" aria-hidden="true" />
            <span>Paste here</span>
          </Button>
        </div>
      )}
    </div>
  );
}
