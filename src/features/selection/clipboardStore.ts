import { create } from 'zustand';
import { assertNever, type BoardElement } from '../../core/model';
import { createId } from '../../shared/utils/id';

export const SMARTBOARD_COPY_PREFIX = 'smartboard-copy:';

export interface ClipboardState {
  elements: BoardElement[];
  copyToken: string | null;
  copyElements: (items: readonly BoardElement[], writeSystemMarker?: boolean) => string | null;
  clearClipboard: () => void;
}

function deepCloneElement(el: BoardElement): BoardElement {
  switch (el.type) {
    case 'stroke':
      return {
        ...el,
        points: el.points.map((pt) => ({ ...pt })),
      };
    case 'shape':
    case 'text':
      return { ...el };
    case 'image':
      return el.crop ? { ...el, crop: { ...el.crop } } : { ...el };
    default:
      return assertNever(el);
  }
}

export const PASTE_OFFSET = 32;

export function buildClipboardMarker(token: string): string {
  return `${SMARTBOARD_COPY_PREFIX}${token}`;
}

export function isMatchingClipboardMarker(
  text: string,
  expectedToken: string | null,
): boolean {
  if (!expectedToken) return false;
  return text.trim() === buildClipboardMarker(expectedToken);
}

export const useClipboardStore = create<ClipboardState>((set) => ({
  elements: [],
  copyToken: null,
  copyElements: (items, writeSystemMarker = true) => {
    if (items.length === 0) return null;
    const token = createId();
    set({ elements: items.map(deepCloneElement), copyToken: token });
    if (
      writeSystemMarker &&
      typeof navigator !== 'undefined' &&
      typeof navigator.clipboard?.writeText === 'function'
    ) {
      // Best-effort so external clipboard images get superseded when copying inside the app.
      void navigator.clipboard.writeText(buildClipboardMarker(token)).catch(() => {
        // Ignore permission/insecure-context errors; native `copy` event also handles this.
      });
    }
    return token;
  },
  clearClipboard: () => set({ elements: [], copyToken: null }),
}));

/**
 * Returns fresh cloned elements with new IDs and a slight visible offset so
 * pasted/duplicated items never sit completely hidden on top of the original.
 */
export function cloneElementsWithOffset(
  items: readonly BoardElement[],
  offsetX = PASTE_OFFSET,
  offsetY = PASTE_OFFSET,
): BoardElement[] {
  const groupIdMap = new Map<string, string>();
  return items.map((el) => {
    const cloned = deepCloneElement(el);
    let nextGroupId: string | undefined;
    if (cloned.groupId) {
      const existing = groupIdMap.get(cloned.groupId);
      if (existing) {
        nextGroupId = existing;
      } else {
        nextGroupId = createId();
        groupIdMap.set(cloned.groupId, nextGroupId);
      }
    }
    const base: BoardElement = {
      ...cloned,
      id: createId(),
      x: el.x + offsetX,
      y: el.y + offsetY,
    };
    if (nextGroupId) {
      base.groupId = nextGroupId;
    }
    delete base.locked;
    return base;
  });
}
