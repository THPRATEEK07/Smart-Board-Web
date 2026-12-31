import { useEffect } from 'react';
import type { ActiveTool } from '../../core/store';

export interface ShortcutHandlers {
  onSelectTool?: (tool: ActiveTool) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onDuplicate?: () => void;
  onDeleteSelection?: () => void;
  onGroup?: () => void;
  onUngroup?: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || target.isContentEditable;
}

/**
 * Keyboard shortcuts for tools, undo/redo, duplicate, and delete.
 * Note: Ctrl/Cmd+C and Ctrl/Cmd+V are intentionally NOT prevented here so the
 * browser fires native `copy` and `paste` events, allowing pasting whatever was
 * copied most recently (a board item or an image from outside the app).
 */
export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;

      const isMod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (isMod && key === 'z') {
        if (event.shiftKey) {
          if (handlers.onRedo) {
            event.preventDefault();
            handlers.onRedo();
          }
        } else if (handlers.onUndo) {
          event.preventDefault();
          handlers.onUndo();
        }
        return;
      }

      if (isMod && key === 'd' && handlers.onDuplicate) {
        event.preventDefault();
        handlers.onDuplicate();
        return;
      }

      if (isMod && key === 'g') {
        if (event.shiftKey && handlers.onUngroup) {
          event.preventDefault();
          handlers.onUngroup();
          return;
        }
        if (!event.shiftKey && handlers.onGroup) {
          event.preventDefault();
          handlers.onGroup();
          return;
        }
      }

      if ((key === 'delete' || key === 'backspace') && handlers.onDeleteSelection) {
        event.preventDefault();
        handlers.onDeleteSelection();
        return;
      }

      if (isMod || event.altKey) return;

      if (key === 'p' && handlers.onSelectTool) {
        handlers.onSelectTool('pen');
      } else if (key === 'e' && handlers.onSelectTool) {
        handlers.onSelectTool('eraser');
      } else if (key === 'v' && handlers.onSelectTool) {
        handlers.onSelectTool('select');
      } else if (key === 'h' && handlers.onSelectTool) {
        handlers.onSelectTool('hand');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers]);
}
