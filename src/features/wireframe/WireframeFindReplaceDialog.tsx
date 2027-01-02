import { useMemo, useState } from 'react';
import type { WireframeNode } from '../../core/model';
import { Button, Dialog } from '../../shared/ui';
import { findAndReplaceInNodes } from './wireframeLayoutOps';

export interface WireframeFindReplaceDialogProps {
  open: boolean;
  nodes: readonly WireframeNode[];
  onOpenChange: (open: boolean) => void;
  onReplaceAll: (find: string, replace: string, caseSensitive: boolean) => void;
}

export function WireframeFindReplaceDialog({
  open,
  nodes,
  onOpenChange,
  onReplaceAll,
}: WireframeFindReplaceDialogProps) {
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);

  const matchCount = useMemo(() => {
    if (!find.trim()) return 0;
    return findAndReplaceInNodes(nodes, find, replace, caseSensitive).count;
  }, [caseSensitive, find, nodes, replace]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Find and replace text"
      description="Updates matching labels across every block on this wireframe board. Undoable."
      className="max-w-md"
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
          Find
          <input
            type="text"
            data-testid="wf-find-input"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="Text to search for…"
            className="rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-ink"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
          Replace with
          <input
            type="text"
            data-testid="wf-replace-input"
            value={replace}
            onChange={(e) => setReplace(e.target.value)}
            placeholder="New text…"
            className="rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-ink"
          />
        </label>

        <label className="flex items-center gap-2 text-xs font-bold text-ink">
          <input
            type="checkbox"
            checked={caseSensitive}
            onChange={(e) => setCaseSensitive(e.target.checked)}
          />
          <span>Match upper/lower case</span>
        </label>

        <p className="m-0 text-xs text-ink-muted">
          {find.trim()
            ? `${matchCount} ${matchCount === 1 ? 'match' : 'matches'} found.`
            : 'Type a word or phrase to preview matches.'}
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={matchCount === 0}
            data-testid="wf-replace-apply"
            onClick={() => {
              onReplaceAll(find, replace, caseSensitive);
              onOpenChange(false);
            }}
          >
            Replace all ({matchCount})
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
