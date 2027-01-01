import { FolderOpen, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Dialog } from '../shared/ui';
import {
  deletePresentationDeck,
  listPresentationSummaries,
  type PresentationSummary,
} from './presentationsDb';

export interface MyPresentationsDialogProps {
  open: boolean;
  currentDeckId: string;
  onOpenChange: (open: boolean) => void;
  onOpenDeck: (id: string) => void;
  onNewDeck: () => void;
}

export function MyPresentationsDialog({
  open,
  currentDeckId,
  onOpenChange,
  onOpenDeck,
  onNewDeck,
}: MyPresentationsDialogProps) {
  const [items, setItems] = useState<PresentationSummary[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const reload = async () => {
    try {
      setItems(await listPresentationSummaries());
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    void listPresentationSummaries()
      .then((list) => {
        if (active) setItems(list);
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="My presentations"
      description="Saved automatically on this device. Pick one to continue editing."
      className="max-w-lg"
    >
      <div className="flex flex-col gap-3">
        <Button
          variant="primary"
          onClick={() => {
            onNewDeck();
            onOpenChange(false);
          }}
        >
          Start new presentation
        </Button>

        {items.length === 0 ? (
          <p className="m-0 text-sm text-ink-muted">No saved presentations yet.</p>
        ) : (
          <ul className="m-0 flex max-h-72 list-none flex-col gap-2 overflow-y-auto p-0">
            {items.map((item) => {
              const confirming = confirmId === item.id;
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-sm font-bold text-ink">
                      {item.title}
                      {item.id === currentDeckId ? (
                        <span className="ml-2 text-xs font-normal text-accent">(open)</span>
                      ) : null}
                    </p>
                    <p className="m-0 text-xs text-ink-muted">
                      {item.slideCount} {item.slideCount === 1 ? 'slide' : 'slides'}
                    </p>
                  </div>

                  {confirming ? (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void deletePresentationDeck(item.id).then(reload);
                          setConfirmId(null);
                        }}
                        className="min-h-9 cursor-pointer rounded-md bg-danger px-2.5 text-xs font-bold text-white"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="min-h-9 cursor-pointer rounded-md border border-border px-2 text-xs font-bold text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-1.5">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          onOpenDeck(item.id);
                          onOpenChange(false);
                        }}
                      >
                        <FolderOpen className="h-4 w-4" aria-hidden="true" />
                        <span>Open</span>
                      </Button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        onClick={() => setConfirmId(item.id)}
                        className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md border border-border text-ink-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
