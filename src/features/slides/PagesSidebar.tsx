import { Plus, Trash2 } from 'lucide-react';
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
}

export function PagesSidebar({
  readOnly = false,
  onSelectSlide,
  onDeleteSlide,
}: PagesSidebarProps) {
  const slideIds = useDocumentStore((state) => state.project.slideIds);
  const slidesById = useDocumentStore((state) => state.slidesById);
  const activeSlideId = useDocumentStore((state) => state.activeSlideId);
  const setActiveSlide = useDocumentStore((state) => state.setActiveSlide);
  const addSlide = useDocumentStore((state) => state.addSlide);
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

  const canDelete = !readOnly && slideIds.length > 1;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <Button
        variant="primary"
        disabled={readOnly}
        onClick={handleAddPage}
        className="w-full shrink-0"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        <span>Add page</span>
      </Button>

      <ol className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto p-0">
        {slideIds.map((slideId, index) => {
          const slide = slidesById[slideId];
          if (!slide) return null;
          const isActive = slideId === activeSlideId;
          const pageNumber = index + 1;

          return (
            <li
              key={slideId}
              className={cn(
                'flex flex-col gap-1 rounded-md border-2 p-2 transition-colors',
                isActive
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
                    'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md',
                    'text-ink-muted hover:bg-danger-soft hover:text-danger',
                    'disabled:cursor-not-allowed disabled:opacity-35',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                  )}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
