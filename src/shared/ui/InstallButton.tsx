import { Download, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Dialog } from '../ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isAlreadyInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  if ((window.navigator as { standalone?: boolean }).standalone === true) return true;
  return false;
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export interface InstallButtonProps {
  variant?: 'primary' | 'secondary';
  className?: string;
}

export function InstallButton({ variant = 'secondary', className }: InstallButtonProps) {
  const [installed, setInstalled] = useState<boolean>(() => isAlreadyInstalled());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [stepsOpen, setStepsOpen] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setStepsOpen(true);
  };

  const ios = isIosDevice();

  return (
    <>
      <Button
        variant={variant}
        onClick={() => void handleClick()}
        className={className}
        data-testid="install-sketora-btn"
      >
        {ios ? (
          <Smartphone className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Download className="h-5 w-5" aria-hidden="true" />
        )}
        <span>Install SKETORA</span>
      </Button>

      <Dialog
        open={stepsOpen}
        onOpenChange={setStepsOpen}
        title="Install SKETORA"
        description="Add SKETORA to your home screen or desktop so it opens fast and works offline."
      >
        {ios ? (
          <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-base text-ink">
            <li>Tap the <strong>Share</strong> button in Safari.</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> in the top right corner.</li>
          </ol>
        ) : (
          <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-base text-ink">
            <li>Open your browser menu (three dots in the top corner).</li>
            <li>Choose <strong>Install SKETORA</strong> or <strong>Add to Home screen</strong>.</li>
            <li>Confirm to launch SKETORA like a regular app, even offline.</li>
          </ol>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="primary" onClick={() => setStepsOpen(false)}>
            Got it
          </Button>
        </div>
      </Dialog>
    </>
  );
}
