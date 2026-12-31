import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

/**
 * Manages Presentation mode using the Fullscreen API where supported
 * (with full-window layout fallback for browsers such as iPhone Safari)
 * and requests a Screen Wake Lock while presenting.
 */
export function usePresentationMode() {
  const [isPresenting, setIsPresenting] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (!sentinel) return;
    try {
      await sentinel.release();
    } catch {
      // Ignore release errors when the OS already revoked the wake lock.
    }
  }, []);

  const enter = useCallback(async () => {
    setIsPresenting(true);

    try {
      if (
        typeof document !== 'undefined' &&
        !document.fullscreenElement &&
        typeof document.documentElement.requestFullscreen === 'function'
      ) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Graceful fallback to full-window presentation layout.
    }

    try {
      const nav = navigator as {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock?.request) {
        wakeLockRef.current = await nav.wakeLock.request('screen');
      }
    } catch {
      // Wake lock is optional; ignore if unsupported or denied.
    }
  }, []);

  const exit = useCallback(async () => {
    setIsPresenting(false);
    await releaseWakeLock();

    try {
      if (
        typeof document !== 'undefined' &&
        document.fullscreenElement &&
        typeof document.exitFullscreen === 'function'
      ) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen was already exited by the browser.
    }
  }, [releaseWakeLock]);

  useEffect(() => {
    if (!isPresenting) return;
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        // Keep full-window presenting active only if fullscreen wasn't used;
        // if user exited browser fullscreen via Esc, release wake lock & exit cleanly.
        setIsPresenting(false);
        void releaseWakeLock();
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [isPresenting, releaseWakeLock]);

  useEffect(() => {
    return () => {
      void releaseWakeLock();
    };
  }, [releaseWakeLock]);

  return { isPresenting, enter, exit };
}
