import {
  Check,
  ClipboardPaste,
  Hand,
  Highlighter,
  Lasso,
  Pen,
  Pencil,
  Sparkles,
  SquareDashed,
  Trash2,
  Type,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { commitSlideElementsChange } from '../../core/history/historyStore';
import type { StrokeTool } from '../../core/model';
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
import { BACKGROUND_PATTERNS } from '../slides/gridBackground';
import { Button } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';

export type ToolPopupKind = 'pen' | 'eraser' | 'select';

const WRITING_STYLES: readonly { id: StrokeTool; label: string }[] = [
  { id: 'pen', label: 'Pen' },
  { id: 'pencil', label: 'Pencil' },
  { id: 'marker', label: 'Marker' },
  { id: 'highlighter', label: 'Highlight' },
] as const;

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
 * Compact floating popup of options for Pen, Eraser or Select above the control bar.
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
  const activeTool = useToolStore((state) => state.activeTool);
  const writingTool = useToolStore((state) => state.writingTool);
  const color = useToolStore((state) => state.color);
  const strokeWidth = useToolStore((state) => state.strokeWidth);
  const opacity = useToolStore((state) => state.opacity);
  const drawWithFinger = useToolStore((state) => state.drawWithFinger);
  const eraserMode = useToolStore((state) => state.eraserMode);
  const eraserSize = useToolStore((state) => state.eraserSize);
  const selectionMode = useToolStore((state) => state.selectionMode);
  const setActiveTool = useToolStore((state) => state.setActiveTool);
  const setWritingTool = useToolStore((state) => state.setWritingTool);
  const setColor = useToolStore((state) => state.setColor);
  const setStrokeWidth = useToolStore((state) => state.setStrokeWidth);
  const setOpacity = useToolStore((state) => state.setOpacity);
  const setDrawWithFinger = useToolStore((state) => state.setDrawWithFinger);
  const setEraserMode = useToolStore((state) => state.setEraserMode);
  const setEraserSize = useToolStore((state) => state.setEraserSize);
  const setSelectionMode = useToolStore((state) => state.setSelectionMode);
  const setSlideBackground = useDocumentStore((state) => state.setSlideBackground);
  const setSlidePattern = useDocumentStore((state) => state.setSlidePattern);
  const currentPattern = useDocumentStore(
    (state) => state.slidesById[slideId]?.background.pattern ?? 'none',
  );
  const hasClipboard = useClipboardStore((state) => state.elements.length > 0);

  useEffect(() => {
    const handleOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && popupRef.current?.contains(target)) {
        return;
      }
      if (
        target instanceof Element &&
        target.closest('[data-testid="floating-control-bar"], [data-testid="landscape-tool-strip"]')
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

  const renderStyleIcon = (id: StrokeTool) => {
    if (id === 'pencil') return <Pencil className="h-4 w-4" aria-hidden="true" />;
    if (id === 'highlighter') return <Highlighter className="h-4 w-4" aria-hidden="true" />;
    return <Pen className={cn('h-4 w-4', id === 'marker' && 'stroke-[2.75]')} aria-hidden="true" />;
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
      className="max-h-[min(calc(100dvh-3.75rem),34rem)] w-80 max-w-[calc(100vw-4.5rem)] overflow-y-auto rounded-lg border border-border bg-surface p-3 shadow-lg"
      style={{ zIndex: 'var(--sb-z-sheet)' }}
    >
      {kind === 'pen' ? (
        <div className="flex flex-col gap-3">
          <div>
            <p className="m-0 mb-1.5 text-sm font-bold text-ink">Tool style</p>
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Writing style">
              {WRITING_STYLES.map((style) => {
                const selected = activeTool === 'pen' && writingTool === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    aria-label={style.id === 'highlighter' ? 'Highlighter' : style.label}
                    aria-pressed={selected}
                    disabled={readOnly}
                    onClick={() => {
                      setWritingTool(style.id);
                      onClose();
                    }}
                    className={cn(
                      'flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[11px]',
                      selected
                        ? 'border-accent bg-accent-soft font-bold text-accent'
                        : 'border-border bg-surface text-ink hover:bg-surface-hover',
                    )}
                  >
                    {renderStyleIcon(style.id)}
                    <span>{style.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-label="Laser pointer"
                aria-pressed={activeTool === 'laser'}
                onClick={() => {
                  setActiveTool('laser');
                  onClose();
                }}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border text-sm',
                  activeTool === 'laser'
                    ? 'border-accent bg-accent-soft font-bold text-accent'
                    : 'border-border bg-surface text-ink hover:bg-surface-hover',
                )}
              >
                <Sparkles className="h-4 w-4 text-danger" aria-hidden="true" />
                <span>Laser</span>
              </button>
              <button
                type="button"
                aria-label="Text tool"
                aria-pressed={activeTool === 'text'}
                disabled={readOnly}
                onClick={() => {
                  setActiveTool('text');
                  onClose();
                }}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border text-sm',
                  activeTool === 'text'
                    ? 'border-accent bg-accent-soft font-bold text-accent'
                    : 'border-border bg-surface text-ink hover:bg-surface-hover',
                )}
              >
                <Type className="h-4 w-4" aria-hidden="true" />
                <span>Text</span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="m-0 text-sm font-bold text-ink">Ink colour</p>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-ink-muted">
                <span>Custom</span>
                <input
                  type="color"
                  aria-label="Custom ink colour"
                  value={color}
                  disabled={readOnly}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-border bg-surface p-0.5"
                />
              </label>
            </div>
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

          <label className="flex flex-col gap-1 text-sm">
            <span className="flex items-center justify-between font-bold text-ink">
              <span>Opacity</span>
              <span className="text-xs font-normal text-ink-muted">
                {Math.round(opacity * 100)}%
              </span>
            </span>
            <input
              type="range"
              aria-label="Ink opacity"
              min={15}
              max={100}
              step={5}
              value={Math.round(opacity * 100)}
              disabled={readOnly}
              onChange={(e) => setOpacity(Number(e.target.value) / 100)}
              className="h-2 w-full cursor-pointer accent-accent"
            />
          </label>

          <button
            type="button"
            role="switch"
            aria-checked={drawWithFinger}
            onClick={() => setDrawWithFinger(!drawWithFinger, true)}
            className={cn(
              'flex min-h-11 w-full cursor-pointer items-center justify-between rounded-md border px-3 text-sm',
              drawWithFinger
                ? 'border-border bg-surface text-ink hover:bg-surface-hover'
                : 'border-accent bg-accent-soft font-bold text-accent',
            )}
          >
            <span className="flex items-center gap-2">
              <Hand className="h-4 w-4" aria-hidden="true" />
              <span>Draw with finger</span>
            </span>
            <span className="text-xs font-bold">
              {drawWithFinger ? 'On' : 'Off (palm safe)'}
            </span>
          </button>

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

          <div>
            <p className="m-0 mb-1.5 text-sm font-bold text-ink">Grid</p>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Page grid">
              {BACKGROUND_PATTERNS.map((pat) => {
                const selected = currentPattern === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    aria-label={`${pat.label} grid`}
                    aria-pressed={selected}
                    disabled={readOnly}
                    onClick={() => setSlidePattern(slideId, pat.id)}
                    className={cn(
                      'min-h-10 cursor-pointer rounded-md border px-2 text-xs font-bold',
                      selected
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border bg-surface text-ink hover:bg-surface-hover',
                    )}
                  >
                    {pat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : kind === 'eraser' ? (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Eraser mode">
            <button
              type="button"
              aria-pressed={eraserMode === 'stroke'}
              onClick={() => setEraserMode('stroke')}
              className={cn(
                'min-h-11 cursor-pointer rounded-md border-2 px-2 text-sm',
                eraserMode === 'stroke'
                  ? 'border-accent bg-accent-soft font-bold text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              Whole stroke
            </button>
            <button
              type="button"
              aria-pressed={eraserMode === 'partial'}
              onClick={() => setEraserMode('partial')}
              className={cn(
                'min-h-11 cursor-pointer rounded-md border-2 px-2 text-sm',
                eraserMode === 'partial'
                  ? 'border-accent bg-accent-soft font-bold text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              Part of stroke
            </button>
          </div>
          {eraserMode === 'partial' ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="flex items-center justify-between font-bold text-ink">
                <span>Eraser size</span>
                <span className="text-xs font-normal text-ink-muted">{eraserSize}px</span>
              </span>
              <input
                type="range"
                aria-label="Eraser size"
                min={10}
                max={90}
                step={2}
                value={eraserSize}
                onChange={(e) => setEraserSize(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-accent"
              />
            </label>
          ) : (
            <p className="m-0 text-sm text-ink-muted">
              Drag across any stroke to remove it. Tap Undo if you change your mind.
            </p>
          )}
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

