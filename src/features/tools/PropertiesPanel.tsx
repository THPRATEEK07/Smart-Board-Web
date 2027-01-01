import { Check, ClipboardPaste, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import { commitSlideElementsChange } from '../../core/history/historyStore';
import { useDocumentStore, useToolStore } from '../../core/store';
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
import { BACKGROUND_PATTERNS } from '../slides/gridBackground';
import { BackupActions } from './BackupActions';

export interface PropertiesPanelProps {
  slideId: string;
  backgroundColor: string;
  elementCount: number;
  readOnly?: boolean;
  onOpenProjects?: () => void;
  onOpenSearch?: () => void;
  onOpenMaths?: () => void;
  onOpenExport?: () => void;
  onOpenHelp?: () => void;
  zoomPercent?: number;
  onZoomStep?: (factor: number) => void;
  onResetScreen?: () => void;
  buttonSize?: 'normal' | 'large';
  onChangeButtonSize?: (size: 'normal' | 'large') => void;
  onSaveCopy?: () => void;
  onOpenCopyFile?: (file: File) => void;
  onAddImageFile?: (file: File) => void;
  onPasteImage?: () => void;
}

export function PropertiesPanel({
  slideId,
  backgroundColor,
  elementCount,
  readOnly = false,
  onOpenProjects,
  onOpenSearch,
  onOpenMaths,
  onOpenExport,
  onOpenHelp,
  zoomPercent,
  onZoomStep,
  onResetScreen,
  buttonSize = 'normal',
  onChangeButtonSize,
  onSaveCopy,
  onOpenCopyFile,
  onAddImageFile,
  onPasteImage,
}: PropertiesPanelProps) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const activeTool = useToolStore((state) => state.activeTool);
  const writingTool = useToolStore((state) => state.writingTool);
  const color = useToolStore((state) => state.color);
  const strokeWidth = useToolStore((state) => state.strokeWidth);
  const opacity = useToolStore((state) => state.opacity);
  const drawWithFinger = useToolStore((state) => state.drawWithFinger);
  const eraserMode = useToolStore((state) => state.eraserMode);
  const eraserSize = useToolStore((state) => state.eraserSize);
  const setActiveTool = useToolStore((state) => state.setActiveTool);
  const setWritingTool = useToolStore((state) => state.setWritingTool);
  const setColor = useToolStore((state) => state.setColor);
  const setStrokeWidth = useToolStore((state) => state.setStrokeWidth);
  const setOpacity = useToolStore((state) => state.setOpacity);
  const setDrawWithFinger = useToolStore((state) => state.setDrawWithFinger);
  const setEraserMode = useToolStore((state) => state.setEraserMode);
  const setEraserSize = useToolStore((state) => state.setEraserSize);
  const setSlideBackground = useDocumentStore((state) => state.setSlideBackground);
  const setSlidePattern = useDocumentStore((state) => state.setSlidePattern);
  const currentPattern = useDocumentStore(
    (state) => state.slidesById[slideId]?.background.pattern ?? 'none',
  );

  const visibleSwatches = getVisibleInkSwatches(backgroundColor);

  const handleBackgroundChange = (nextBg: string) => {
    setSlideBackground(slideId, nextBg);
    if (getContrastRatio(color, nextBg) < MIN_VISIBLE_CONTRAST_RATIO) {
      setColor(getReadableDefaultInk(nextBg));
    }
  };

  const handleImagePick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file && onAddImageFile) {
      onAddImageFile(file);
    }
  };

  const handleClearPage = () => {
    commitSlideElementsChange(slideId, (draft) => {
      draft.length = 0;
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {activeTool === 'pen' ? (
        <>
          <section aria-label="Writing style">
            <h2 className="m-0 mb-2 text-base font-bold text-ink">Writing style</h2>
            <div className="grid grid-cols-2 gap-2">
              {(['pen', 'pencil', 'marker', 'highlighter'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-pressed={writingTool === style}
                  disabled={readOnly}
                  onClick={() => setWritingTool(style)}
                  className={cn(
                    'min-h-11 cursor-pointer rounded-md border-2 px-2 text-sm capitalize',
                    writingTool === style
                      ? 'border-accent bg-accent-soft font-bold text-accent'
                      : 'border-border bg-surface text-ink hover:bg-surface-hover',
                  )}
                >
                  {style}
                </button>
              ))}
            </div>
          </section>

          <section aria-label="Ink colour">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="m-0 text-base font-bold text-ink">Ink colour</h2>
              <label className="flex cursor-pointer items-center gap-1.5 text-sm text-ink-muted">
                <span>Custom</span>
                <input
                  type="color"
                  aria-label="Custom ink colour"
                  value={color}
                  disabled={readOnly}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-border bg-surface p-0.5"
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
                    onClick={() => setColor(swatch.hex)}
                    className={cn(
                      'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md border-2',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      selected
                        ? 'border-accent shadow-sm ring-2 ring-accent'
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
          </section>

          <section aria-label="Line thickness">
            <h2 className="m-0 mb-2 text-base font-bold text-ink">Thickness</h2>
            <div className="flex flex-col gap-2">
              {THICKNESS_PRESETS.map((preset) => {
                const selected = strokeWidth === preset.width;
                const dotSize = Math.round(preset.width * 0.75 + 4);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={readOnly}
                    onClick={() => setStrokeWidth(preset.width)}
                    className={cn(
                      'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-md border-2 px-3 text-base',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      selected
                        ? 'border-accent bg-accent-soft font-bold text-accent'
                        : 'border-border bg-surface text-ink hover:bg-surface-hover',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center"
                    >
                      <span
                        className="rounded-full bg-current"
                        style={{ width: dotSize, height: dotSize }}
                      />
                    </span>
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-label="Opacity and palm rejection" className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="flex items-center justify-between font-bold text-ink">
                <span>Opacity</span>
                <span className="font-normal text-ink-muted">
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
                'flex min-h-12 w-full cursor-pointer items-center justify-between rounded-md border px-3 text-sm',
                drawWithFinger
                  ? 'border-border bg-surface text-ink hover:bg-surface-hover'
                  : 'border-accent bg-accent-soft font-bold text-accent',
              )}
            >
              <span>Draw with finger</span>
              <span className="font-bold">{drawWithFinger ? 'On' : 'Off'}</span>
            </button>
          </section>
        </>
      ) : null}

      <section aria-label="Extra tools" className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={activeTool === 'laser'}
          onClick={() => setActiveTool('laser')}
          className={cn(
            'min-h-11 cursor-pointer rounded-md border-2 px-2 text-sm',
            activeTool === 'laser'
              ? 'border-accent bg-accent-soft font-bold text-accent'
              : 'border-border bg-surface text-ink hover:bg-surface-hover',
          )}
        >
          Laser pointer
        </button>
        <button
          type="button"
          aria-pressed={activeTool === 'text'}
          disabled={readOnly}
          onClick={() => setActiveTool('text')}
          className={cn(
            'min-h-11 cursor-pointer rounded-md border-2 px-2 text-sm',
            activeTool === 'text'
              ? 'border-accent bg-accent-soft font-bold text-accent'
              : 'border-border bg-surface text-ink hover:bg-surface-hover',
          )}
        >
          Text box
        </button>
      </section>

      {activeTool === 'eraser' ? (
        <section aria-label="Eraser mode" className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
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
                <span className="font-normal text-ink-muted">{eraserSize}px</span>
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
              Drag across a stroke to remove it. Tap Undo if you change your mind.
            </p>
          )}
        </section>
      ) : null}

      {activeTool === 'hand' ? (
        <p className="m-0 text-base text-ink-muted">
          Drag to move around the page. Use two fingers or scroll to zoom.
        </p>
      ) : null}

      <section aria-label="Page background">
        <h2 className="m-0 mb-2 text-base font-bold text-ink">Page colour</h2>
        <div className="flex flex-wrap gap-2">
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
                  'inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-md border-2 px-3 text-sm',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                  selected
                    ? 'border-accent bg-accent-soft font-bold text-accent'
                    : 'border-border bg-surface text-ink hover:bg-surface-hover',
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-5 w-5 rounded-sm border border-border-strong"
                  style={{ backgroundColor: bg.hex }}
                />
                <span>{bg.id === 'green' ? 'Green' : bg.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Page grid">
        <h2 className="m-0 mb-2 text-base font-bold text-ink">Grid</h2>
        <div className="flex flex-wrap gap-1.5">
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
                  'min-h-10 cursor-pointer rounded-md border-2 px-2.5 text-sm',
                  selected
                    ? 'border-accent bg-accent-soft font-bold text-accent'
                    : 'border-border bg-surface text-ink hover:bg-surface-hover',
                )}
              >
                {pat.label}
              </button>
            );
          })}
        </div>
      </section>

      {onOpenProjects ? (
        <Button variant="secondary" onClick={onOpenProjects} className="w-full">
          <span>Your boards</span>
        </Button>
      ) : null}

      {onZoomStep && onResetScreen ? (
        <section
          aria-label="Zoom and view"
          data-testid="menu-zoom-controls"
          className="flex flex-col gap-2 rounded-lg border border-border bg-surface-muted/50 p-2.5"
        >
          <span className="text-xs font-bold text-ink-muted">Zoom &amp; view</span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              aria-label="Zoom out"
              onClick={() => onZoomStep(0.8)}
              className="min-h-11 flex-1 px-2 text-sm"
            >
              −
            </Button>
            <span className="min-w-12 text-center text-sm font-bold text-ink">
              {zoomPercent ?? 100}%
            </span>
            <Button
              variant="secondary"
              aria-label="Zoom in"
              onClick={() => onZoomStep(1.25)}
              className="min-h-11 flex-1 px-2 text-sm"
            >
              +
            </Button>
          </div>
          <Button
            variant="secondary"
            onClick={onResetScreen}
            className="min-h-11 w-full text-sm"
          >
            Reset screen
          </Button>
        </section>
      ) : null}

      {onOpenSearch ? (
        <Button
          variant="secondary"
          data-testid="options-search-btn"
          onClick={onOpenSearch}
          className="w-full"
        >
          <span>Search images &amp; articles</span>
        </Button>
      ) : null}

      {onOpenMaths ? (
        <Button variant="secondary" onClick={onOpenMaths} className="w-full">
          <span>Maths tools</span>
        </Button>
      ) : null}

      {onOpenExport ? (
        <Button variant="secondary" onClick={onOpenExport} className="w-full">
          <span>Export PDF / PNG</span>
        </Button>
      ) : null}

      {onChangeButtonSize ? (
        <section aria-label="Button size" className="border-t border-border pt-4">
          <h2 className="m-0 mb-2 text-base font-bold text-ink">Button size</h2>
          <div className="grid grid-cols-2 gap-2">
            {(['normal', 'large'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                aria-pressed={buttonSize === sz}
                onClick={() => onChangeButtonSize(sz)}
                className={cn(
                  'min-h-12 cursor-pointer rounded-md border-2 px-3 text-sm font-bold capitalize',
                  buttonSize === sz
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink hover:bg-surface-hover',
                )}
              >
                {sz}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {onOpenHelp ? (
        <Button variant="secondary" onClick={onOpenHelp} className="w-full">
          <span>Help &amp; shortcuts</span>
        </Button>
      ) : null}

      <div className="border-t border-border pt-4">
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

      {onAddImageFile && onPasteImage ? (
        <section
          aria-label="Images"
          className="flex flex-col gap-2 border-t border-border pt-4"
        >
          <h2 className="m-0 text-base font-bold text-ink">Image</h2>
          <Button
            variant="secondary"
            disabled={readOnly}
            onClick={() => imageInputRef.current?.click()}
            className="w-full"
          >
            <ImagePlus className="h-5 w-5" aria-hidden="true" />
            <span>Choose image</span>
          </Button>
          <Button
            variant="secondary"
            disabled={readOnly}
            onClick={onPasteImage}
            className="w-full"
          >
            <ClipboardPaste className="h-5 w-5" aria-hidden="true" />
            <span>Paste image</span>
          </Button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.svg"
            aria-label="Choose image file"
            data-testid="panel-image-file-input"
            onChange={handleImagePick}
            className="hidden"
          />
        </section>
      ) : null}

      {onSaveCopy && onOpenCopyFile ? (
        <BackupActions
          readOnly={readOnly}
          onSaveCopy={onSaveCopy}
          onOpenCopyFile={onOpenCopyFile}
        />
      ) : null}
    </div>
  );
}
