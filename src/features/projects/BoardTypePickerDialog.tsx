import type { BoardType } from '../../core/model';
import { Dialog } from '../../shared/ui';

export interface BoardTypePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (boardType: BoardType) => void;
}

/**
 * Large two-card chooser shown whenever a teacher creates a new board.
 */
export function BoardTypePickerDialog({
  open,
  onOpenChange,
  onSelect,
}: BoardTypePickerDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Choose your board style"
      description="Pick how you want to teach today. Both work with all your tools and save offline."
      className="max-w-2xl"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          data-testid="pick-board-pages"
          onClick={() => onSelect('pages')}
          className="group flex cursor-pointer flex-col gap-3 rounded-xl border-2 border-border bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-focus"
        >
          <div className="flex h-32 w-full items-center justify-center rounded-lg border border-border bg-canvas-surround p-3">
            <svg viewBox="0 0 180 100" className="h-full w-full" aria-hidden="true">
              <rect x="18" y="14" width="110" height="72" rx="6" fill="#FFFFFF" stroke="#8D96A5" strokeWidth="2" />
              <rect x="30" y="26" width="54" height="6" rx="3" fill="#1D5CD7" />
              <rect x="30" y="40" width="84" height="4" rx="2" fill="#CBD5E1" />
              <rect x="30" y="50" width="72" height="4" rx="2" fill="#CBD5E1" />
              <rect x="30" y="60" width="60" height="4" rx="2" fill="#CBD5E1" />
              <rect x="136" y="22" width="28" height="20" rx="3" fill="#FFFFFF" stroke="#1D5CD7" strokeWidth="2" />
              <rect x="136" y="48" width="28" height="20" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            </svg>
          </div>
          <div>
            <span className="block text-lg font-bold text-ink group-hover:text-accent">
              Page board
            </span>
            <span className="mt-1 block text-sm text-ink-muted">
              Neat pages like a notebook — flip forward and back, great for lessons and PDFs.
            </span>
          </div>
        </button>

        <button
          type="button"
          data-testid="pick-board-canvas"
          onClick={() => onSelect('canvas')}
          className="group flex cursor-pointer flex-col gap-3 rounded-xl border-2 border-border bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-focus"
        >
          <div className="flex h-32 w-full items-center justify-center rounded-lg border border-border bg-canvas-surround p-3">
            <svg viewBox="0 0 180 100" className="h-full w-full" aria-hidden="true">
              <rect x="6" y="6" width="168" height="88" rx="6" fill="#FFFFFF" stroke="#8D96A5" strokeDasharray="5 4" strokeWidth="2" />
              <circle cx="38" cy="30" r="2" fill="#CBD5E1" />
              <circle cx="66" cy="30" r="2" fill="#CBD5E1" />
              <circle cx="94" cy="30" r="2" fill="#CBD5E1" />
              <circle cx="122" cy="30" r="2" fill="#CBD5E1" />
              <circle cx="150" cy="30" r="2" fill="#CBD5E1" />
              <circle cx="38" cy="54" r="2" fill="#CBD5E1" />
              <circle cx="66" cy="54" r="2" fill="#CBD5E1" />
              <circle cx="94" cy="54" r="2" fill="#CBD5E1" />
              <circle cx="122" cy="54" r="2" fill="#CBD5E1" />
              <circle cx="150" cy="54" r="2" fill="#CBD5E1" />
              <rect x="24" y="22" width="42" height="22" rx="4" fill="#E8F0FE" stroke="#1D5CD7" strokeWidth="2" />
              <circle cx="118" cy="38" r="16" fill="#FEF3C7" stroke="#D96B00" strokeWidth="2" />
              <path d="M 66 33 L 100 37" stroke="#1B2028" strokeWidth="2" strokeLinecap="round" />
              <path d="M 52 72 Q 86 58 118 76 T 156 64" fill="none" stroke="#1E7A46" strokeWidth="2.5" strokeLinecap="round" />
              <rect x="62" y="64" width="38" height="18" rx="4" fill="#FFFFFF" stroke="#6D28D9" strokeWidth="2" />
            </svg>
          </div>
          <div>
            <span className="block text-lg font-bold text-ink group-hover:text-accent">
              Big canvas
            </span>
            <span className="mt-1 block text-sm text-ink-muted">
              One endless space to pan and zoom freely — great for mind maps and big diagrams.
            </span>
          </div>
        </button>
      </div>
    </Dialog>
  );
}
