export type TabLockStatus = 'checking' | 'owner' | 'readonly';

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
function makeSenderId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

/**
 * Coordinates single-writer access across browser tabs for the local project.
 * Primary: Web Locks API (`ifAvailable: true`) + BroadcastChannel release notify.
 * Fallback: BroadcastChannel ping/pong check; if neither API exists, grants owner.
 */
export function acquireTabLock(
  onStatusChange: (status: TabLockStatus) => void,
): TabLockHandle {
  let disposed = false;
  let holdsWebLock = false;
  let releaseWebLock: (() => void) | null = null;
  const senderId = makeSenderId();

  const channel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

  const attemptWebLock = () => {
    if (disposed || !hasWebLocks()) {
      return false;
    }

    void navigator.locks.request(
      LOCK_NAME,
      { mode: 'exclusive', ifAvailable: true },
      async (lock) => {
        if (disposed) return;
        if (!lock) {
          onStatusChange('readonly');
          return;
        }
        holdsWebLock = true;
        onStatusChange('owner');
        channel?.postMessage({ type: 'owner-here', senderId } satisfies LockMessage);

        await new Promise<void>((resolve) => {
          releaseWebLock = resolve;
        });
        holdsWebLock = false;
      },
    );
    return true;
  };

  if (channel) {
    channel.onmessage = (event: MessageEvent<LockMessage>) => {
      if (disposed || !event.data || event.data.senderId === senderId) return;
      if (event.data.type === 'ping' && holdsWebLock) {
        channel.postMessage({ type: 'owner-here', senderId } satisfies LockMessage);
      } else if (event.data.type === 'owner-released') {
        if (hasWebLocks()) {
          attemptWebLock();
        }
      }
    };
  }

  const usedWebLocks = attemptWebLock();

  if (!usedWebLocks) {
    // Fallback when Web Locks API is unavailable.
    if (!channel) {
      onStatusChange('owner');
    } else {
      let heardOwner = false;
      const previousHandler = channel.onmessage;
      channel.onmessage = (event: MessageEvent<LockMessage>) => {
        if (event.data?.type === 'owner-here' && event.data.senderId !== senderId) {
          heardOwner = true;
          onStatusChange('readonly');
        }
        previousHandler?.call(channel, event);
      };
      channel.postMessage({ type: 'ping', senderId } satisfies LockMessage);
      setTimeout(() => {
        if (disposed) return;
        if (!heardOwner) {
          holdsWebLock = true;
          onStatusChange('owner');
        }
      }, 150);
    }
  }

  const release = () => {
    if (disposed) return;
    disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', release);
    }
    if (holdsWebLock) {
      channel?.postMessage({
        type: 'owner-released',
        senderId,
      } satisfies LockMessage);
    }
    releaseWebLock?.();
    releaseWebLock = null;
    channel?.close();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', release);
  }

  return { release };
}
