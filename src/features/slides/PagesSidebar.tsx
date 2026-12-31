import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileUp,
  Plus,
  Trash2,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { useDocumentStore, useToolStore } from '../../core/store';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../../shared/tokens/contrast';
import { Button } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { SlideThumbnail } from './SlideThumbnail';

export interface PagesSidebarProps {
  readOnly?: boolean;
  onSelectSlide?: (slideId: string) => void;
  onDeleteSlide?: (slideId: string) => void;
  onImportPdfFile?: (file: File) => void;
}

export function PagesSidebar({
  readOnly = false,
  onSelectSlide,
  onDeleteSlide,
  onImportPdfFile,
}: PagesSidebarProps) {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [dragSlideId, setDragSlideId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const slideIds = useDocumentStore((state) => state.project.slideIds);
  const slidesById = useDocumentStore((state) => state.slidesById);
  const activeSlideId = useDocumentStore((state) => state.activeSlideId);
  const setActiveSlide = useDocumentStore((state) => state.setActiveSlide);
  const addSlide = useDocumentStore((state) => state.addSlide);
  const insertSlideAfter = useDocumentStore((state) => state.insertSlideAfter);
  const duplicateSlide = useDocumentStore((state) => state.duplicateSlide);
  const moveSlide = useDocumentStore((state) => state.moveSlide);
  const color = useToolStore((state) => state.color);
  const setColor = useToolStore((state) => state.setColor);

  const ensureReadableInk = (bgColor: string) => {
    if (getContrastRatio(color, bgColor) < MIN_VISIBLE_CONTRAST_RATIO) {
      setColor(getReadableDefaultInk(bgColor));
    }
  };

  const handleAddPage = () => {
    const newSlide = addSlide();
    ensureReadableInk(newSlide.background.color);
    onSelectSlide?.(newSlide.id);
  };

  const handleSelect = (slideId: string) => {
    const slide = slidesById[slideId];
    if (!slide) return;
    setActiveSlide(slideId);
    ensureReadableInk(slide.background.color);
    onSelectSlide?.(slideId);
  };

  const handlePdfPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file && onImportPdfFile) {
      onImportPdfFile(file);
    }
  };

  const canDelete = !readOnly && slideIds.length > 1;
  const iconBtn = cn(
    'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md',
    'text-ink-muted hover:bg-surface-hover hover:text-ink',
    'disabled:cursor-not-allowed disabled:opacity-30',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex shrink-0 flex-col gap-2">
        <Button
          variant="primary"
          disabled={readOnly}
          onClick={handleAddPage}
          className="w-full"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Add page</span>
        </Button>

        {onImportPdfFile ? (
          <>
            <Button
              variant="secondary"
              disabled={readOnly}
              onClick={() => pdfInputRef.current?.click()}
              className="w-full"
            >
              <FileUp className="h-5 w-5" aria-hidden="true" />
              <span>Import PDF</span>
            </Button>
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Import PDF file"
              data-testid="pdf-file-input"
              onChange={handlePdfPick}
              className="hidden"
            />
          </>
        ) : null}
      </div>

      <ol className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto p-0">
        {slideIds.map((slideId, index) => {
          const slide = slidesById[slideId];
          if (!slide) return null;
          const isActive = slideId === activeSlideId;
          const isDropTarget = dropTargetId === slideId && dragSlideId !== slideId;
          const pageNumber = index + 1;

          return (
            <li
              key={slideId}
              draggable={!readOnly && slideIds.length > 1}
              onDragStart={() => setDragSlideId(slideId)}
              onDragOver={(e) => {
                if (!dragSlideId || dragSlideId === slideId) return;
                e.preventDefault();
                setDropTargetId(slideId);
              }}
              onDragLeave={() => {
                if (dropTargetId === slideId) setDropTargetId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragSlideId && dragSlideId !== slideId) {
                  moveSlide(dragSlideId, index);
                }
                setDragSlideId(null);
                setDropTargetId(null);
              }}
              onDragEnd={() => {
                setDragSlideId(null);
                setDropTargetId(null);
              }}
              className={cn(
                'flex flex-col gap-1 rounded-md border-2 p-2 transition-colors',
                isDropTarget
                  ? 'border-dashed border-accent bg-accent-soft'
                  : isActive
                    ? 'border-accent bg-accent-soft'
                    : 'border-border bg-surface hover:border-border-strong',
              )}
            >
              <button
                type="button"
                aria-label={`Open page ${pageNumber}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelect(slideId)}
                className={cn(
                  'w-full cursor-pointer border-0 bg-transparent p-0 text-left',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                )}
              >
                <SlideThumbnail slide={slide} />
              </button>

              <div className="flex items-center justify-between gap-1">
                <span
                  className={cn(
                    'text-sm',
                    isActive ? 'font-bold text-accent' : 'text-ink-muted',
                  )}
                >
                  Page {pageNumber}
                </span>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label={`Move page ${pageNumber} up`}
                    title={`Move page ${pageNumber} up`}
                    disabled={readOnly || index === 0}
                    onClick={() => moveSlide(slideId, index - 1)}
                    className={iconBtn}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move page ${pageNumber} down`}
                    title={`Move page ${pageNumber} down`}
                    disabled={readOnly || index === slideIds.length - 1}
                    onClick={() => moveSlide(slideId, index + 1)}
                    className={iconBtn}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Insert page after page ${pageNumber}`}
                    title={`Insert page after page ${pageNumber}`}
                    disabled={readOnly}
                    onClick={() => {
                      const next = insertSlideAfter(slideId);
                      ensureReadableInk(next.background.color);
                    }}
                    className={iconBtn}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Duplicate page ${pageNumber}`}
                    title={`Duplicate page ${pageNumber}`}
                    disabled={readOnly}
                    onClick={() => {
                      const copy = duplicateSlide(slideId);
                      if (copy) ensureReadableInk(copy.background.color);
                    }}
                    className={iconBtn}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete page ${pageNumber}`}
                    title={
                      slideIds.length <= 1
                        ? 'The last page cannot be deleted. Use Clear page instead.'
                        : `Delete page ${pageNumber}`
                    }
                    disabled={!canDelete}
                    onClick={() => onDeleteSlide?.(slideId)}
                    className={cn(
                      iconBtn,
                      'hover:bg-danger-soft hover:text-danger',
                    )}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

