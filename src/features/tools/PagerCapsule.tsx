import { ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { cn } from '../../shared/utils/cn';

export interface PagerCapsuleProps {
  currentIndex: number;
  totalPages: number;
  onOpenPages: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function PagerCapsule({
  currentIndex,
  totalPages,
  onOpenPages,
  onPrev,
  onNext,
}: PagerCapsuleProps) {
  const btn = cn(
    'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md',
    'text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  );

  return (
    <div
      role="group"
      aria-label="Page navigation"
      data-testid="pager-capsule"
      className="flex items-center gap-0.5 rounded-lg border border-border bg-surface p-1 shadow-md"
      style={{ zIndex: 'var(--sb-z-toolbar)' }}
    >
      <button type="button" aria-label="Pages" onClick={onOpenPages} className={btn}>
        <Layers className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="mx-0.5 h-6 w-px bg-border" aria-hidden="true" />

      <button
        type="button"
        aria-label="Previous page"
        disabled={currentIndex <= 0}
        onClick={onPrev}
        className={btn}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <span
        data-testid="page-count"
        className="min-w-12 px-1 text-center text-sm font-bold text-ink select-none"
      >
        {currentIndex + 1}/{totalPages}
      </span>

      <button
        type="button"
        aria-label="Next page"
        disabled={currentIndex >= totalPages - 1}
        onClick={onNext}
        className={btn}
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
