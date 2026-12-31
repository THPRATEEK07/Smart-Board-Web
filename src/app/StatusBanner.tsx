import { Button } from '../shared/ui';
import type { SaveStatus } from '../core/persistence/useAutosave';

export interface StatusBannerProps {
  status: SaveStatus;
  onDownloadBackup: () => void;
}

export function StatusBanner({ status, onDownloadBackup }: StatusBannerProps) {
  if (status === 'readonly') {
    return (
      <div
        role="status"
        data-testid="readonly-banner"
        className="flex shrink-0 items-center justify-center border-b border-warning bg-warning-soft px-4 py-2 text-center text-sm font-bold text-warning"
      >
        This board is open in another tab. This tab is view only so nothing gets
        overwritten.
      </div>
    );
  }

  if (status === 'corrupted') {
    return (
      <div
        role="alert"
        className="flex shrink-0 flex-wrap items-center justify-center gap-3 border-b border-danger bg-danger-soft px-4 py-2 text-center text-sm font-bold text-danger"
      >
        <span>
          Could not read saved work safely. We did not overwrite it. Save a copy before
          making changes.
        </span>
        <Button variant="secondary" onClick={onDownloadBackup} className="px-3 text-sm">
          Save a copy
        </Button>
      </div>
    );
  }

  return null;
}
