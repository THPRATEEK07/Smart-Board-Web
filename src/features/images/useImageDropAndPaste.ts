import { useCallback, useEffect, useState, type DragEvent } from 'react';

export interface UseImageDropAndPasteOptions {
  readOnly: boolean;
  onImageFile: (file: File) => void;
  onMessage: (message: string, tone: 'info' | 'warning' | 'danger') => void;
}

export function useImageDropAndPaste({
  readOnly,
  onImageFile,
  onMessage,
}: UseImageDropAndPasteOptions) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Desktop Ctrl/Cmd+V image paste (only intercepts when clipboard holds an image file).
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (readOnly) return;
      if (
        event.target instanceof HTMLElement &&
        ['input', 'textarea'].includes(event.target.tagName.toLowerCase())
      ) {
        return;
      }
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            onImageFile(file);
            return;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onImageFile, readOnly]);

  const pasteFromClipboardButton = useCallback(async () => {
    if (readOnly) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.read !== 'function'
    ) {
      onMessage(
        'Tap Ctrl+V to paste an image, or use Choose image.',
        'info',
      );
      return;
    }

    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((type) => type.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const ext = imageType.split('/')[1]?.replace('svg+xml', 'svg') ?? 'png';
          const file = new File([blob], `pasted-image.${ext}`, { type: imageType });
          onImageFile(file);
          return;
        }
      }
      onMessage('No image found on the clipboard. Copy an image first.', 'info');
    } catch {
      onMessage(
        'Clipboard access was blocked. Use Choose image or press Ctrl+V.',
        'warning',
      );
    }
  }, [onImageFile, onMessage, readOnly]);

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (readOnly) return;
      if (event.dataTransfer?.types?.includes('Files')) {
        event.preventDefault();
        setIsDraggingOver(true);
      }
    },
    [readOnly],
  );

  const handleDragLeave = useCallback((event: DragEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDraggingOver(false);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      setIsDraggingOver(false);
      if (readOnly) return;
      const file = event.dataTransfer?.files?.[0];
      if (!file) return;
      event.preventDefault();
      onImageFile(file);
    },
    [onImageFile, readOnly],
  );

  return {
    isDraggingOver,
    pasteFromClipboardButton,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}
