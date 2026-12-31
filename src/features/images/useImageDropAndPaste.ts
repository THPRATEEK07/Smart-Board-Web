import { useCallback, useEffect, useState, type DragEvent } from 'react';
import {
  buildClipboardMarker,
  isMatchingClipboardMarker,
  useClipboardStore,
} from '../selection/clipboardStore';

export interface UseImageDropAndPasteOptions {
  readOnly: boolean;
  onImageFile: (file: File) => void;
  onCopyBoardSelection?: () => string | null;
  onPasteBoardSelection?: () => void;
  onMessage: (message: string, tone: 'info' | 'warning' | 'danger') => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || target.isContentEditable;
}

export function resolveClipboardPasteAction(
  clipboardData: DataTransfer | null,
  copyToken: string | null,
  hasBoardClipboard: boolean,
): { kind: 'image'; file: File } | { kind: 'board-items' } | { kind: 'none' } {
  if (clipboardData) {
    const text = clipboardData.getData('text/plain') || '';
    if (isMatchingClipboardMarker(text, copyToken) && hasBoardClipboard) {
      return { kind: 'board-items' };
    }

    const items = clipboardData.items ? Array.from(clipboardData.items) : [];
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) return { kind: 'image', file };
      }
    }

    const files = clipboardData.files ? Array.from(clipboardData.files) : [];
    for (const file of files) {
      if (file.type.startsWith('image/')) {
        return { kind: 'image', file };
      }
    }
  }

  if (hasBoardClipboard) {
    return { kind: 'board-items' };
  }
  return { kind: 'none' };
}

export function useImageDropAndPaste({
  readOnly,
  onImageFile,
  onCopyBoardSelection,
  onPasteBoardSelection,
  onMessage,
}: UseImageDropAndPasteOptions) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Native copy event so Ctrl/Cmd+C puts a Smartboard marker on the system clipboard.
  useEffect(() => {
    const handleCopy = (event: ClipboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const selectedText = window.getSelection()?.toString();
      if (selectedText) return;
      if (!onCopyBoardSelection) return;
      const token = onCopyBoardSelection();
      if (token && event.clipboardData) {
        event.preventDefault();
        event.clipboardData.setData('text/plain', buildClipboardMarker(token));
      }
    };

    window.addEventListener('copy', handleCopy);
    return () => window.removeEventListener('copy', handleCopy);
  }, [onCopyBoardSelection]);

  // Native paste event: pastes whatever was copied most recently (board item OR image).
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (readOnly || isTypingTarget(event.target)) return;
      const { elements, copyToken } = useClipboardStore.getState();
      const action = resolveClipboardPasteAction(
        event.clipboardData,
        copyToken,
        elements.length > 0,
      );
      if (action.kind === 'image') {
        event.preventDefault();
        onImageFile(action.file);
      } else if (action.kind === 'board-items' && onPasteBoardSelection) {
        event.preventDefault();
        onPasteBoardSelection();
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onImageFile, onPasteBoardSelection, readOnly]);

  const pasteFromClipboardButton = useCallback(async () => {
    if (readOnly) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.read !== 'function'
    ) {
      onMessage('Tap Ctrl+V to paste an image, or use Choose image.', 'info');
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
