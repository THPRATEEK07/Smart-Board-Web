import {
  Eraser,
  Hand,
  ImagePlus,
  MousePointer2,
  Pen,
  Plus,
  Shapes,
} from 'lucide-react';
import { useState } from 'react';
import type { ShapeKind } from '../../core/model';
import { useDocumentStore, useToolStore } from '../../core/store';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../../shared/tokens/contrast';
import { cn } from '../../shared/utils/cn';
import { ImagePopup } from '../images/ImagePopup';
import { ShapesPopup } from '../shapes/ShapesPopup';
import { ToolOptionsPopup, type ToolPopupKind } from './ToolOptionsPopup';

export interface LandscapeToolStripProps {
  slideId: string;
  isCanvas?: boolean;
  backgroundColor: string;
  elementCount: number;
  readOnly?: boolean;
  onPaste?: () => void;
  onAddShape?: (kind: ShapeKind) => void;
  onStartPolygon?: () => void;
  onAddImageFile?: (file: File) => void;
  onPasteImage?: () => void;
}

/**
 * Narrow vertical tool strip docked beside the canvas on landscape phones
 * (in normal flex flow, so NOTHING covers the fitted page!).
 * Every touch target is at least 44×44 px (`min-h-11 min-w-11`).
 */
export function LandscapeToolStrip({
  slideId,
  isCanvas = false,
  backgroundColor,
  elementCount,
  readOnly = false,
  onPaste,
  onAddShape,
  onStartPolygon,
  onAddImageFile,
  onPasteImage,
}: LandscapeToolStripProps) {
  const activeTool = useToolStore((state) => state.activeTool);
  const setActiveTool = useToolStore((state) => state.setActiveTool);
  const addSlide = useDocumentStore((state) => state.addSlide);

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
    setShapesOpen(false);
    setImageOpen(false);
  };

  const stripBtn = (active: boolean) =>
    cn(
      'flex h-11 min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border',
      'transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus',
      'disabled:cursor-not-allowed disabled:opacity-40',
      active
        ? 'border-accent bg-accent-soft text-accent'
        : 'border-transparent text-ink hover:bg-surface-hover',
    );

  return (
    <div className="relative flex shrink-0">
      <nav
        aria-label="Board tools"
        data-testid="landscape-tool-strip"
        className="flex h-full w-13 flex-col items-center gap-0 overflow-y-auto border-r border-border bg-surface py-0.5 pl-[env(safe-area-inset-left)] pr-1"
      >
        <button
          type="button"
          aria-label="Pen"
          aria-pressed={activeTool === 'pen'}
          disabled={readOnly}
          onClick={() => handleToolClick('pen')}
          className={stripBtn(activeTool === 'pen')}
        >
          <Pen className="h-5 w-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label="Eraser"
          aria-pressed={activeTool === 'eraser'}
          disabled={readOnly}
          onClick={() => handleToolClick('eraser')}
          className={stripBtn(activeTool === 'eraser')}
        >
          <Eraser className="h-5 w-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label="Select"
          aria-pressed={activeTool === 'select'}
          disabled={readOnly}
          onClick={() => handleToolClick('select')}
          className={stripBtn(activeTool === 'select')}
        >
          <MousePointer2 className="h-5 w-5" aria-hidden="true" />
        </button>

        {onAddShape ? (
          <button
            type="button"
            aria-label="Shapes"
            aria-expanded={shapesOpen}
            disabled={readOnly}
            onClick={() => {
              setPopupKind(null);
              setImageOpen(false);
              setShapesOpen((v) => !v);
            }}
            className={stripBtn(shapesOpen)}
          >
            <Shapes className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}

        {onAddImageFile ? (
          <button
            type="button"
            aria-label="Image"
            aria-expanded={imageOpen}
            disabled={readOnly}
            onClick={() => {
              setPopupKind(null);
              setShapesOpen(false);
              setImageOpen((v) => !v);
            }}
            className={stripBtn(imageOpen)}
          >
            <ImagePlus className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}

        {!isCanvas ? (
          <button
            type="button"
            aria-label="Add page"
            disabled={readOnly}
            onClick={handleAddPage}
            className={stripBtn(false)}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          aria-label="Hand"
          aria-pressed={activeTool === 'hand'}
          onClick={() => {
            setPopupKind(null);
            setShapesOpen(false);
            setImageOpen(false);
            setActiveTool('hand');
          }}
          className={stripBtn(activeTool === 'hand')}
        >
          <Hand className="h-5 w-5" aria-hidden="true" />
        </button>
      </nav>

      {/* Popovers open beside the strip, bounded cleanly to 360px height */}
      {popupKind ? (
        <div
          className="fixed top-12 left-15 max-h-[calc(100dvh-3.5rem)] pl-[env(safe-area-inset-left)]"
          style={{ zIndex: 'var(--sb-z-sheet)' }}
        >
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

      {shapesOpen && onAddShape ? (
        <div
          className="fixed top-12 left-15 max-h-[calc(100dvh-3.5rem)] pl-[env(safe-area-inset-left)]"
          style={{ zIndex: 'var(--sb-z-sheet)' }}
        >
          <ShapesPopup
            onPickShape={onAddShape}
            onStartPolygon={onStartPolygon}
            onClose={() => setShapesOpen(false)}
          />
        </div>
      ) : null}

      {imageOpen && onAddImageFile && onPasteImage ? (
        <div
          className="fixed top-12 left-15 max-h-[calc(100dvh-3.5rem)] pl-[env(safe-area-inset-left)]"
          style={{ zIndex: 'var(--sb-z-sheet)' }}
        >
          <ImagePopup
            readOnly={readOnly}
            onPickFile={onAddImageFile}
            onPasteFromClipboard={onPasteImage}
            onClose={() => setImageOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
