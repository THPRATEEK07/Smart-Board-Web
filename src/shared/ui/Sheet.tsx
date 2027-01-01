import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export type SheetSide = 'left' | 'right' | 'bottom';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: SheetSide;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

const sideClasses: Record<SheetSide, string> = {
  left: 'inset-y-0 left-0 h-full w-80 max-w-[85vw] border-r',
  right: 'inset-y-0 right-0 h-full w-80 max-w-[85vw] border-l',
  bottom:
    'inset-x-0 bottom-0 max-h-[82dvh] w-full rounded-t-lg border-t pb-[max(1rem,env(safe-area-inset-bottom))]',
};

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  side = 'left',
  children,
  className,
  bodyClassName,
}: SheetProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          className="fixed inset-0 bg-backdrop"
          style={{ zIndex: 'var(--sb-z-backdrop)' }}
        />
        <RadixDialog.Content
          data-side={side}
          className={cn(
            'fixed flex flex-col border-border bg-surface text-ink shadow-lg',
            'focus-visible:outline-2 focus-visible:outline-focus',
            sideClasses[side],
            className,
          )}
          style={{ zIndex: 'var(--sb-z-sheet)' }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <RadixDialog.Title className="truncate text-lg font-bold text-ink">
                {title}
              </RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="text-sm text-ink-muted">
                  {description}
                </RadixDialog.Description>
              ) : null}
            </div>
            <RadixDialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className={cn(
                  'inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-md',
                  'border border-transparent text-ink hover:bg-surface-hover',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                )}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </RadixDialog.Close>
          </div>
          <div className={cn('min-h-0 flex-1 overflow-y-auto p-4', bodyClassName)}>
            {children}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
