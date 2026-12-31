import { X } from 'lucide-react';
import { useState } from 'react';

const WELCOME_STORAGE_KEY = 'sb_seen_welcome_v1';

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(WELCOME_STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}

export function WelcomeTip() {
  const [visible, setVisible] = useState(() => !readSeen());

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  };

  return (
    <div
      role="note"
      data-testid="welcome-tip"
      className="fixed bottom-24 left-1/2 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-lg border border-accent/30 bg-surface px-4 py-2 text-sm text-ink shadow-md max-[1080px]:bottom-40"
      style={{ zIndex: 25 }}
    >
      <span>
        <strong>Start writing right away</strong> — everything saves automatically on this
        device.
      </span>
      <button
        type="button"
        aria-label="Dismiss tip"
        onClick={dismiss}
        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover hover:text-ink"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
