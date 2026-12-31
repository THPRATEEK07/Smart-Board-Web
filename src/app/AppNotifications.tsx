import { Toast, type ToastTone } from '../shared/ui';
import type { DeletedSlideInfo } from '../core/store';

export interface AppNotificationsProps {
  deletedInfo: DeletedSlideInfo | null;
  notice: { message: string; tone: ToastTone } | null;
  readOnly: boolean;
  onUndoDelete: (info: DeletedSlideInfo) => void;
  onDismissDeleted: () => void;
  onDismissNotice: () => void;
}

export function AppNotifications({
  deletedInfo,
  notice,
  readOnly,
  onUndoDelete,
  onDismissDeleted,
  onDismissNotice,
}: AppNotificationsProps) {
  if (deletedInfo) {
    return (
      <Toast
        message="Page deleted."
        actionLabel="Undo"
        onAction={() => {
          if (!readOnly) onUndoDelete(deletedInfo);
          onDismissDeleted();
        }}
        onDismiss={onDismissDeleted}
      />
    );
  }
  if (notice) {
    return (
      <Toast message={notice.message} tone={notice.tone} onDismiss={onDismissNotice} />
    );
  }
  return null;
}
