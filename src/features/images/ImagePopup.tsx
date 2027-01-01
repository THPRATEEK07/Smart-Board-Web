import { ClipboardPaste, ImagePlus } from 'lucide-react';
import { useEffect, useRef, type ChangeEvent } from 'react';
import { Button } from '../../shared/ui';

export interface ImagePopupProps {
  readOnly?: boolean;
  onPickFile: (file: File) => void;
  onPasteFromClipboard: () => void;
  onClose: () => void;
}

export function ImagePopup({
  readOnly = false,
  onPickFile,
  onPasteFromClipboard,
  onClose,
}: ImagePopupProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && ref.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest('[data-testid="floating-control-bar"], [data-testid="landscape-tool-strip"]')
      ) {
        return;
      }
      onClose();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      onPickFile(file);
      onClose();
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Add image"
      data-testid="image-popup"
      className="max-h-[calc(100dvh-3.75rem)] w-72 max-w-[calc(100vw-4.5rem)] overflow-y-auto rounded-lg border border-border bg-surface p-3 shadow-lg"
      style={{ zIndex: 'var(--sb-z-sheet)' }}
    >
      <p className="m-0 mb-2 text-sm font-bold text-ink">Add an image</p>
      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          disabled={readOnly}
          onClick={() => inputRef.current?.click()}
          className="w-full"
        >
          <ImagePlus className="h-5 w-5" aria-hidden="true" />
          <span>Choose image</span>
        </Button>

        <Button
          variant="secondary"
          disabled={readOnly}
          onClick={() => {
            onPasteFromClipboard();
            onClose();
          }}
          className="w-full"
        >
          <ClipboardPaste className="h-5 w-5" aria-hidden="true" />
          <span>Paste image</span>
        </Button>

        <p className="m-0 text-sm text-ink-muted">
          You can also drop a PNG, JPG, WebP, GIF, or SVG right onto the page.
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.svg"
          aria-label="Choose image file"
          data-testid="image-file-input"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    </div>
  );
}
