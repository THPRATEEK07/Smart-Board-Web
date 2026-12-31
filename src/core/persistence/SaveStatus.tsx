import { AlertTriangle, Check, Download, Lock, Loader2 } from 'lucide-react';
import { Button } from '../../shared/ui';
import type { SaveStatus } from './useAutosave';

export interface SaveStatusIndicatorProps {
  status: SaveStatus;
  compact?: boolean;
  onDownloadBackup?: () => void;
}

export function SaveStatusIndicator({
  status,
  compact = false,
  onDownloadBackup,
}: SaveStatusIndicatorProps) {
  if (status === 'loading') return null;

  if (status === 'saving') {
    return (
      <span
        data-testid="save-status"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        {compact ? null : <span>Saving…</span>}
      </span>
    );
  }

  if (status === 'saved') {
    return (
      <span
        data-testid="save-status"
        className="inline-flex items-center gap-1.5 text-sm text-success"
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        {compact ? null : <span>Saved</span>}
      </span>
    );
  }

  if (status === 'readonly') {
    return (
      <span
        data-testid="save-status"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-warning"
      >
        <Lock className="h-4 w-4" aria-hidden="true" />
        {compact ? null : <span>View only</span>}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2" data-testid="save-status">
      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-danger">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        {compact ? null : <span>Could not save</span>}
      </span>
      {onDownloadBackup ? (
        <Button variant="secondary" onClick={onDownloadBackup} className="px-3 text-sm">
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Save a copy</span>
        </Button>
      ) : null}
    </div>
  );
}
