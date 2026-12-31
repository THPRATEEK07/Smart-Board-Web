import { X } from 'lucide-react';
import { cn } from '../utils/cn';
import { Button } from './Button';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastProps {
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

const toneClasses: Record<ToastTone, string> = {
  info: 'border-border-strong bg-surface text-ink',
  success: 'border-success bg-success-soft text-success',
  warning: 'border-warning bg-warning-soft text-warning',
  danger: 'border-danger bg-danger-soft text-danger',
};

export function Toast({
  message,
  tone = 'info',
  actionLabel,
  onAction,
  onDismiss,
}: ToastProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      aria-live={tone === 'danger' ? 'assertive' : 'polite'}
      className={cn(
        'fixed bottom-4 left-1/2 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3',
        'rounded-lg border px-4 py-2 shadow-md',
        'mb-[env(safe-area-inset-bottom)]',
        toneClasses[tone],
      )}
      style={{ zIndex: 'var(--sb-z-toast)' }}
    >
      <p className="m-0 min-w-0 flex-1 text-base font-normal">{message}</p>
      <div className="flex shrink-0 items-center gap-1">
        {actionLabel && onAction ? (
          <Button variant="ghost" onClick={onAction} className="px-3 text-accent">
            {actionLabel}
          </Button>
        ) : null}
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={onDismiss}
          className={cn(
            'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md',
            'hover:bg-surface-hover',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          )}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
