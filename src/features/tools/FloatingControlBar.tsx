import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eraser,
  Hand,
  ImagePlus,
  Minimize2,
  MoreHorizontal,
  MousePointer2,
  LocateFixed,
  Maximize2,
  Pen,
  Plus,
  Redo2,
  Shapes,
  Undo2,
} from 'lucide-react';
import { useState } from 'react';
import {
  redoCurrentSlide,
  undoCurrentSlide,
  useHistoryStore,
} from '../../core/history/historyStore';
import type { ShapeKind } from '../../core/model';
import { useDocumentStore, useToolStore } from '../../core/store';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../../shared/tokens/contrast';
import { ToolButton } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { ImagePopup } from '../images/ImagePopup';
import { ShapesPopup } from '../shapes/ShapesPopup';
import { PagerCapsule } from './PagerCapsule';
import { ToolOptionsPopup, type ToolPopupKind } from './ToolOptionsPopup';

export type BarDockPosition = 'center' | 'left' | 'right';

export interface FloatingControlBarProps {
  slideId: string;
  isCanvas?: boolean;
  onGoToWork?: () => void;
  onZoomToFit?: () => void;
  backgroundColor: string;
  elementCount: number;
  currentIndex: number;
  totalPages: number;
  isPhone: boolean;
  isPresenting: boolean;
  readOnly?: boolean;
  onOpenPages: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onOpenMore?: () => void;
  onPaste?: () => void;
  onAddShape?: (kind: ShapeKind) => void;
  onStartPolygon?: () => void;
  onAddImageFile?: (file: File) => void;
  onPasteImage?: () => void;
  onExitPresent?: () => void;
}

export function FloatingControlBar({
  slideId,
  isCanvas = false,
  onGoToWork,
  onZoomToFit,
  backgroundColor,
  elementCount,
  currentIndex,
  totalPages,
  isPhone,
  isPresenting,
  readOnly = false,
  onOpenPages,
  onPrevPage,
  onNextPage,
  onOpenMore,
  onPaste,
  onAddShape,
  onStartPolygon,
  onAddImageFile,
  onPasteImage,
  onExitPresent,
}: FloatingControlBarProps) {
  const activeTool = useToolStore((state) => state.activeTool);
  const setActiveTool = useToolStore((state) => state.setActiveTool);
  const addSlide = useDocumentStore((state) => state.addSlide);
  const canUndo = useHistoryStore(
    (state) => (state.bySlideId[slideId]?.undo.length ?? 0) > 0,
  );
  const canRedo = useHistoryStore(
    (state) => (state.bySlideId[slideId]?.redo.length ?? 0) > 0,
  );

  const [dock, setDock] = useState<BarDockPosition>('center');
  const [hidden, setHidden] = useState(false);
  const [popupKind, setPopupKind] = useState<ToolPopupKind | null>(null);
  const [shapesOpen, setShapesOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);

  const handleToolClick = (tool: 'pen' | 'eraser' | 'select') => {
    setShapesOpen(false);
    setImageOpen(false);
    if (activeTool === tool) {
      setPopupKind((curr) => (curr === tool ? null : tool));
    } else {
      setActiveTool(tool);
      setPopupKind(tool);
    }
  };

  const toggleShapes = () => {
    setPopupKind(null);
    setImageOpen(false);
    setShapesOpen((open) => !open);
  };

  const toggleImage = () => {
    setPopupKind(null);
    setShapesOpen(false);
    setImageOpen((open) => !open);
  };

  const handleAddPage = () => {
    const newSlide = addSlide();
    const currentColor = useToolStore.getState().color;
    if (
      getContrastRatio(currentColor, newSlide.background.color) <
      MIN_VISIBLE_CONTRAST_RATIO
    ) {
      useToolStore.getState().setColor(getReadableDefaultInk(newSlide.background.color));
    }
    setPopupKind(null);
  };

  if (isPhone) {
    return (
      <>
        {isPresenting && onExitPresent ? (
          <div
            className="fixed top-3 right-3 pt-[env(safe-area-inset-top)]"
            style={{ zIndex: 'var(--sb-z-dialog)' }}
          >
            <button
              type="button"
              aria-label="Exit"
              onClick={onExitPresent}
              className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 text-sm font-bold text-ink shadow-md hover:bg-surface-hover"
            >
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
              <span>Exit</span>
            </button>
          </div>
        ) : null}

        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 flex flex-col items-center gap-2 pb-[env(safe-area-inset-bottom)]"
          style={{ zIndex: 'var(--sb-z-toolbar)' }}
        >
          {shapesOpen && onAddShape ? (
            <div className="pointer-events-auto">
              <ShapesPopup
                onPickShape={onAddShape}
                onStartPolygon={onStartPolygon}
                onClose={() => setShapesOpen(false)}
              />
            </div>
          ) : null}

          {popupKind ? (
            <div className="pointer-events-auto">
              <ToolOptionsPopup
                kind={popupKind}
                slideId={slideId}
                backgroundColor={backgroundColor}
                elementCount={elementCount}
                readOnly={readOnly}
                onPaste={onPaste}
                onClose={() => setPopupKind(null)}
              />
            </div>
          ) : null}

          <nav
            aria-label="Drawing tools"
            data-testid="floating-control-bar"
            className="pointer-events-auto flex w-full items-center justify-around gap-1 border-t border-border bg-surface px-1 py-1 shadow-md"
          >
            <ToolButton
              icon={<Pen className="h-5 w-5" />}
              label="Pen"
              active={
                activeTool === 'pen' || activeTool === 'laser' || activeTool === 'text'
              }
              disabled={readOnly}
              onClick={() => handleToolClick('pen')}
            />
            <ToolButton
              icon={<Eraser className="h-5 w-5" />}
              label="Eraser"
              active={activeTool === 'eraser'}
              disabled={readOnly}
              onClick={() => handleToolClick('eraser')}
            />
            <ToolButton
              icon={<MousePointer2 className="h-5 w-5" />}
              label="Select"
              active={activeTool === 'select'}
              disabled={readOnly}
              onClick={() => handleToolClick('select')}
            />
            {onAddShape ? (
              <ToolButton
                icon={<Shapes className="h-5 w-5" />}
                label="Shapes"
                active={shapesOpen}
                disabled={readOnly}
                onClick={toggleShapes}
              />
            ) : (
              <ToolButton
                icon={<Hand className="h-5 w-5" />}
                label="Hand"
                active={activeTool === 'hand'}
                onClick={() => {
                  setActiveTool('hand');
                  setPopupKind(null);
                }}
              />
            )}
            <ToolButton
              icon={<MoreHorizontal className="h-5 w-5" />}
              label="More"
              onClick={() => {
                setPopupKind(null);
                setShapesOpen(false);
                onOpenMore?.();
              }}
            />
          </nav>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Bottom-left pager capsule (Page board) OR Go to my work / Zoom to fit (Big canvas) */}
      <div
        className="fixed bottom-3 left-3 mb-[env(safe-area-inset-bottom)]"
        style={{ zIndex: 'var(--sb-z-toolbar)' }}
      >
        {isCanvas ? (
          <div
            role="group"
            aria-label="Canvas navigation"
            data-testid="canvas-nav-capsule"
            className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1 shadow-md"
          >
            {onGoToWork ? (
              <button
                type="button"
                data-testid="go-to-work-btn"
                onClick={onGoToWork}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-ink hover:bg-surface-hover"
              >
                <LocateFixed className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Go to my work</span>
              </button>
            ) : null}
            {onZoomToFit ? (
              <button
                type="button"
                data-testid="zoom-to-fit-btn"
                onClick={onZoomToFit}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-ink hover:bg-surface-hover"
              >
                <Maximize2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Zoom to fit</span>
              </button>
            ) : null}
          </div>
        ) : (
          <PagerCapsule
            currentIndex={currentIndex}
            totalPages={totalPages}
            onOpenPages={onOpenPages}
            onPrev={onPrevPage}
            onNext={onNextPage}
          />
        )}
      </div>

      {/* Floating dockable control bar */}
      <div
        data-dock={dock}
        className={cn(
          'pointer-events-none fixed flex flex-col gap-2 mb-[env(safe-area-inset-bottom)]',
          dock === 'center' &&
            'bottom-3 left-1/2 -translate-x-1/2 items-center max-[1080px]:bottom-20',
          dock === 'left' && 'bottom-20 left-3 items-start',
          dock === 'right' && 'bottom-3 right-3 items-end',
        )}
        style={{ zIndex: 'var(--sb-z-toolbar)' }}
      >
        {!hidden && imageOpen && onAddImageFile && onPasteImage ? (
          <div className="pointer-events-auto">
            <ImagePopup
              readOnly={readOnly}
              onPickFile={onAddImageFile}
              onPasteFromClipboard={onPasteImage}
              onClose={() => setImageOpen(false)}
            />
          </div>
        ) : null}

        {!hidden && shapesOpen && onAddShape ? (
          <div className="pointer-events-auto">
            <ShapesPopup
              onPickShape={onAddShape}
              onStartPolygon={onStartPolygon}
              onClose={() => setShapesOpen(false)}
            />
          </div>
        ) : null}

        {!hidden && popupKind ? (
          <div className="pointer-events-auto">
            <ToolOptionsPopup
              kind={popupKind}
              slideId={slideId}
              backgroundColor={backgroundColor}
              elementCount={elementCount}
              readOnly={readOnly}
              onPaste={onPaste}
              onClose={() => setPopupKind(null)}
            />
          </div>
        ) : null}

        {hidden ? (
          <button
            type="button"
            aria-label="Show toolbar"
            data-testid="show-toolbar-handle"
            onClick={() => setHidden(false)}
            className={cn(
              'pointer-events-auto inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-full',
              'border border-border-strong bg-surface px-4 text-sm font-bold text-ink shadow-md',
              'hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
            )}
          >
            <ChevronUp className="h-5 w-5" aria-hidden="true" />
            <span>Tools</span>
          </button>
        ) : (
          <nav
            aria-label="Drawing tools"
            data-testid="floating-control-bar"
            className="pointer-events-auto flex max-w-[calc(100vw-1.5rem)] items-center gap-0.5 overflow-x-auto rounded-xl border border-border bg-surface p-1 shadow-lg"
          >
            <button
              type="button"
              aria-label="Move bar left"
              title="Move bar left"
              onClick={() => setDock((curr) => (curr === 'right' ? 'center' : 'left'))}
              disabled={dock === 'left'}
              className="inline-flex min-h-12 min-w-10 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <ToolButton
              icon={<Pen className="h-5 w-5" />}
              label="Pen"
              active={
                activeTool === 'pen' || activeTool === 'laser' || activeTool === 'text'
              }
              disabled={readOnly}
              onClick={() => handleToolClick('pen')}
            />
            <ToolButton
              icon={<Eraser className="h-5 w-5" />}
              label="Eraser"
              active={activeTool === 'eraser'}
              disabled={readOnly}
              onClick={() => handleToolClick('eraser')}
            />
            <ToolButton
              icon={<MousePointer2 className="h-5 w-5" />}
              label="Select"
              active={activeTool === 'select'}
              disabled={readOnly}
              onClick={() => handleToolClick('select')}
            />
            {onAddShape ? (
              <ToolButton
                icon={<Shapes className="h-5 w-5" />}
                label="Shapes"
                active={shapesOpen}
                disabled={readOnly}
                onClick={toggleShapes}
              />
            ) : null}
            {onAddImageFile && onPasteImage ? (
              <ToolButton
                icon={<ImagePlus className="h-5 w-5" />}
                label="Image"
                active={imageOpen}
                disabled={readOnly}
                onClick={toggleImage}
              />
            ) : null}
            {!isCanvas ? (
              <ToolButton
                icon={<Plus className="h-5 w-5" />}
                label="Add page"
                disabled={readOnly}
                onClick={handleAddPage}
              />
            ) : null}
            <ToolButton
              icon={<Undo2 className="h-5 w-5" />}
              label="Undo"
              disabled={readOnly || !canUndo}
              onClick={() => undoCurrentSlide(slideId)}
            />
            <ToolButton
              icon={<Redo2 className="h-5 w-5" />}
              label="Redo"
              disabled={readOnly || !canRedo}
              onClick={() => redoCurrentSlide(slideId)}
            />
            <ToolButton
              icon={<Hand className="h-5 w-5" />}
              label="Hand"
              active={activeTool === 'hand'}
              onClick={() => {
                setActiveTool('hand');
                setPopupKind(null);
              }}
            />

            {isPresenting && onExitPresent ? (
              <>
                <div className="mx-1 h-7 w-px bg-border" aria-hidden="true" />
                <ToolButton
                  icon={<Minimize2 className="h-5 w-5" />}
                  label="Exit"
                  onClick={onExitPresent}
                />
              </>
            ) : null}

            <button
              type="button"
              aria-label="Move bar right"
              title="Move bar right"
              onClick={() => setDock((curr) => (curr === 'left' ? 'center' : 'right'))}
              disabled={dock === 'right'}
              className="inline-flex min-h-12 min-w-10 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Hide toolbar"
              title="Hide toolbar"
              onClick={() => {
                setPopupKind(null);
                setHidden(true);
              }}
              className="inline-flex min-h-12 min-w-10 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>
    </>
  );
}
