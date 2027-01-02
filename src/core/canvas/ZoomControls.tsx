import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { MAX_VIEWPORT_SCALE, MIN_VIEWPORT_SCALE } from './coordinates';
import { useViewportStore } from '../store';
import { cn } from '../../shared/utils/cn';

export interface ZoomControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetScreen: () => void;
  compact?: boolean;
  zoomLabelRef?: React.RefObject<HTMLSpanElement | null>;
}

export function ZoomControls({
  onZoomIn,
  onZoomOut,
  onResetScreen,
  compact = false,
  zoomLabelRef,
}: ZoomControlsProps) {
  const scale = useViewportStore((state) => state.scale);
  const percent = Math.round(scale * 100);

  return (
    <div
      role="group"
      aria-label="Zoom and screen controls"
      className={cn(
        'absolute right-3 flex items-center gap-1 rounded-lg border border-border bg-surface p-1 shadow-md',
        compact ? 'bottom-20' : 'top-3',
      )}
      style={{ zIndex: 'var(--sb-z-toolbar)' }}
    >
      <button
        type="button"
        aria-label="Zoom out"
        disabled={scale <= MIN_VIEWPORT_SCALE + 0.001}
        onClick={onZoomOut}
        className={cn(
          'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md',
          'text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        )}
      >
        <ZoomOut className="h-5 w-5" aria-hidden="true" />
      </button>

      <span
        data-testid="zoom-percent"
        className="min-w-14 text-center text-sm font-bold text-ink select-none"
      >
        {zoomLabelRef ? <span ref={zoomLabelRef} /> : `${percent}%`}
      </span>

      <button
        type="button"
        aria-label="Zoom in"
        disabled={scale >= MAX_VIEWPORT_SCALE - 0.001}
        onClick={onZoomIn}
        className={cn(
          'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md',
          'text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        )}
      >
        <ZoomIn className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="mx-1 h-7 w-px bg-border" aria-hidden="true" />

      <button
        type="button"
        aria-label="Reset screen"
        onClick={onResetScreen}
        className={cn(
          'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-sm font-bold',
          'text-ink hover:bg-surface-hover',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        )}
      >
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
        {compact ? null : <span>Reset screen</span>}
      </button>
    </div>
  );
}
