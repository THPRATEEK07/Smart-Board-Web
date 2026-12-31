import { createId } from '../../shared/utils/id';

export type TabLockStatus = 'checking' | 'owner' | 'readonly';

export interface TabLockOptions {
  onStatusChange: (status: TabLockStatus) => void;
  /** Called when the tab returns from bfcache/pagehide so latest data can be reloaded. */
  onResume?: () => void;
}

export interface TabLockHandle {
  release: () => void;
}

const LOCK_NAME = 'smartboard-active-project-lock';
const CHANNEL_NAME = 'smartboard-tab-lock-channel';

interface LockMessage {
  type: 'ping' | 'owner-here' | 'owner-released';
  senderId: string;
}

function hasWebLocks(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof (navigator as { locks?: LockManager }).locks?.request === 'function'
  );
}

/**
 * Coordinates single-writer access across browser tabs for the local project.
 * Primary: Web Locks API (`ifAvailable: true`) + BroadcastChannel release notify.
 * Fallback: BroadcastChannel ping/pong check; if neither API exists, grants owner.
 *
 * Separates `pagehide` suspension from final unmount so `pageshow` (including
 * back/forward cache restores) cleanly reacquires the lock and notifies `onResume`.
 */
export function acquireTabLock(
  onStatusChangeOrOptions: ((status: TabLockStatus) => void) | TabLockOptions,
): TabLockHandle {
  const options: TabLockOptions =
    typeof onStatusChangeOrOptions === 'function'
      ? { onStatusChange: onStatusChangeOrOptions }
      : onStatusChangeOrOptions;

  let disposed = false;
  let suspended = false;
  let holdsWebLock = false;
  let requestInFlight = false;
  let releaseWebLock: (() => void) | null = null;
  let channel: BroadcastChannel | null = null;
  const senderId = createId();

  const openChannel = () => {
    if (channel || typeof BroadcastChannel === 'undefined') return;
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<LockMessage>) => {
      if (disposed || suspended || !event.data || event.data.senderId === senderId) {
        return;
      }
      if (event.data.type === 'ping' && holdsWebLock) {
        channel?.postMessage({ type: 'owner-here', senderId } satisfies LockMessage);
      } else if (event.data.type === 'owner-released') {
        if (hasWebLocks()) {
          void attemptWebLock();
        }
      }
    };
  };

  const closeChannel = (notifyRelease: boolean) => {
    if (notifyRelease && holdsWebLock) {
      channel?.postMessage({
        type: 'owner-released',
        senderId,
      } satisfies LockMessage);
    }
    channel?.close();
    channel = null;
  };

  const attemptWebLock = () => {
    if (disposed || suspended || !hasWebLocks() || holdsWebLock || requestInFlight) {
      return false;
    }

    requestInFlight = true;
    void navigator.locks.request(
      LOCK_NAME,
      { mode: 'exclusive', ifAvailable: true },
      async (lock) => {
        requestInFlight = false;
        if (disposed || suspended) return;
        if (!lock) {
          options.onStatusChange('readonly');
          return;
        }
        holdsWebLock = true;
        options.onStatusChange('owner');
        channel?.postMessage({ type: 'owner-here', senderId } satisfies LockMessage);

        await new Promise<void>((resolve) => {
          releaseWebLock = resolve;
        });
        holdsWebLock = false;
      },
    );
    return true;
  };

  const acquire = () => {
    if (disposed) return;
    suspended = false;
    openChannel();

    const usedWebLocks = attemptWebLock();
    if (!usedWebLocks) {
      if (!channel) {
        holdsWebLock = true;
        options.onStatusChange('owner');
        return;
      }
      let heardOwner = false;
      const activeChannel = channel;
      const previousHandler = activeChannel.onmessage;
      activeChannel.onmessage = (event: MessageEvent<LockMessage>) => {
        if (
          !disposed &&
          !suspended &&
          event.data?.type === 'owner-here' &&
          event.data.senderId !== senderId
        ) {
          heardOwner = true;
          options.onStatusChange('readonly');
        }
        previousHandler?.call(activeChannel, event);
      };
      activeChannel.postMessage({ type: 'ping', senderId } satisfies LockMessage);
      setTimeout(() => {
        if (disposed || suspended) return;
        if (!heardOwner) {
          holdsWebLock = true;
          options.onStatusChange('owner');
        }
      }, 150);
    }
  };

  const handlePageHide = () => {
    if (disposed || suspended) return;
    suspended = true;
    closeChannel(true);
    releaseWebLock?.();
    releaseWebLock = null;
    holdsWebLock = false;
  };

  const handlePageShow = () => {
    if (disposed || !suspended) return;
    acquire();
    options.onResume?.();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
  }

  acquire();

  return {
    release: () => {
      if (disposed) return;
      disposed = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', handlePageHide);
        window.removeEventListener('pageshow', handlePageShow);
      }
      closeChannel(true);
      releaseWebLock?.();
      releaseWebLock = null;
      holdsWebLock = false;
    },
  };
}
