import { create } from 'zustand';
import { assertNever, type BoardElement } from '../../core/model';
import { createId } from '../../shared/utils/id';

export interface ClipboardState {
  elements: BoardElement[];
  copyElements: (items: readonly BoardElement[]) => void;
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
    case 'image':
      return { ...el };
    default:
      return assertNever(el);
  }
}

export const PASTE_OFFSET = 32;

export const useClipboardStore = create<ClipboardState>((set) => ({
  elements: [],
  copyElements: (items) => {
    if (items.length === 0) return;
    set({ elements: items.map(deepCloneElement) });
  },
  clearClipboard: () => set({ elements: [] }),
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
  return items.map((el) => ({
    ...deepCloneElement(el),
    id: createId(),
    x: el.x + offsetX,
    y: el.y + offsetY,
  }));
}
