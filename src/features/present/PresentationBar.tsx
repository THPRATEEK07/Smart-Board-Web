import { ChevronLeft, ChevronRight, Eraser, Minimize2, Pen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToolStore } from '../../core/store';
import { cn } from '../../shared/utils/cn';

export interface PresentationBarProps {
  currentIndex: number;
  totalPages: number;
  readOnly?: boolean;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}

const AUTO_DIM_MS = 3000;

export function PresentationBar({
  currentIndex,
  totalPages,
  readOnly = false,
  onPrev,
  onNext,
  onExit,
}: PresentationBarProps) {
  const activeTool = useToolStore((state) => state.activeTool);
  const setActiveTool = useToolStore((state) => state.setActiveTool);
  const [dimmed, setDimmed] = useState(false);

  useEffect(() => {
    let timer = window.setTimeout(() => setDimmed(true), AUTO_DIM_MS);

    const wake = () => {
      setDimmed(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setDimmed(true), AUTO_DIM_MS);
    };

    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);

  const buttonBase = cn(
    'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 px-3 text-sm font-bold',
    'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
    'disabled:cursor-not-allowed disabled:opacity-40',
  );

  return (
    <div
      role="toolbar"
      aria-label="Presentation controls"
      data-dimmed={dimmed ? 'true' : 'false'}
      onFocus={() => setDimmed(false)}
      onPointerEnter={() => setDimmed(false)}
      className={cn(
        'fixed bottom-4 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto',
        'rounded-lg border border-border bg-surface p-1.5 shadow-lg transition-opacity',
        'mb-[env(safe-area-inset-bottom)]',
        dimmed ? 'opacity-45 hover:opacity-100' : 'opacity-100',
      )}
      style={{ zIndex: 'var(--sb-z-dialog)' }}
    >
      <button
        type="button"
        aria-label="Previous page"
        disabled={currentIndex <= 0}
        onClick={onPrev}
        className={cn(buttonBase, 'border-transparent text-ink hover:bg-surface-hover')}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        <span className="hidden sm:inline">Previous</span>
      </button>

      <span
        data-testid="present-page-count"
        className="min-w-14 px-2 text-center text-sm font-bold text-ink select-none"
      >
        {currentIndex + 1} / {totalPages}
      </span>

      <button
        type="button"
        aria-label="Next page"
        disabled={currentIndex >= totalPages - 1}
        onClick={onNext}
        className={cn(buttonBase, 'border-transparent text-ink hover:bg-surface-hover')}
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="mx-1 h-7 w-px bg-border" aria-hidden="true" />

      <button
        type="button"
        aria-label="Pen"
        aria-pressed={activeTool === 'pen'}
        disabled={readOnly}
        onClick={() => setActiveTool('pen')}
        className={cn(
          buttonBase,
          activeTool === 'pen'
            ? 'border-accent bg-accent-soft text-accent'
            : 'border-transparent text-ink hover:bg-surface-hover',
        )}
      >
        <Pen className="h-5 w-5" aria-hidden="true" />
        <span className="hidden sm:inline">Pen</span>
      </button>

      <button
        type="button"
        aria-label="Eraser"
        aria-pressed={activeTool === 'eraser'}
        disabled={readOnly}
        onClick={() => setActiveTool('eraser')}
        className={cn(
          buttonBase,
          activeTool === 'eraser'
            ? 'border-accent bg-accent-soft text-accent'
            : 'border-transparent text-ink hover:bg-surface-hover',
        )}
      >
        <Eraser className="h-5 w-5" aria-hidden="true" />
        <span className="hidden sm:inline">Eraser</span>
      </button>

      <div className="mx-1 h-7 w-px bg-border" aria-hidden="true" />

      <button
        type="button"
        aria-label="Exit presentation"
        onClick={onExit}
        className={cn(
          buttonBase,
          'border-border-strong bg-surface-muted text-ink hover:bg-surface-hover',
        )}
      >
        <Minimize2 className="h-5 w-5" aria-hidden="true" />
        <span>Exit</span>
      </button>
    </div>
  );
}
