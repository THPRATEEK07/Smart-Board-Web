import { useEffect, useRef, useState } from 'react';
import { Toast } from '../../shared/ui';

/**
 * Registers the offline service worker in prompt mode so a new deployment
 * NEVER reloads the page mid-lesson. Teachers choose when to update.
 */
export function PwaUpdateBanner() {
  const [updateReady, setUpdateReady] = useState(false);
  const updateFnRef = useRef<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    let active = true;
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        if (!active) return;
        const updateSW = registerSW({
          immediate: true,
          onNeedRefresh() {
            if (active) setUpdateReady(true);
          },
        });
        updateFnRef.current = updateSW;
      })
      .catch(() => {
        // Ignore in dev/test or non-SW browsers
      });
    return () => {
      active = false;
    };
  }, []);

  if (!updateReady) return null;

  return (
    <Toast
      tone="info"
      message="Update available — save your work and reload when ready."
      actionLabel="Update"
      onAction={() => {
        void updateFnRef.current?.(true);
      }}
      onDismiss={() => setUpdateReady(false)}
    />
  );
}
