import { create } from 'zustand';
import {
  createEmptyWireframeScene,
  type WireframeScene,
} from '../../core/model';
import { useDocumentStore } from '../../core/store';

const MAX_HISTORY = 100;

interface WireframeHistoryStack {
  past: WireframeScene[];
  future: WireframeScene[];
}

interface WireframeHistoryState {
  stacks: Record<string, WireframeHistoryStack>;
  pushSnapshot: (slideId: string, before: WireframeScene) => void;
  undo: (slideId: string) => boolean;
  redo: (slideId: string) => boolean;
  clear: (slideId: string) => void;
}

export const useWireframeHistory = create<WireframeHistoryState>((set, get) => ({
  stacks: {},

  pushSnapshot: (slideId, before) => {
    set((state) => {
      const current = state.stacks[slideId] ?? { past: [], future: [] };
      const past = [...current.past, before];
      if (past.length > MAX_HISTORY) past.shift();
      return {
        stacks: {
          ...state.stacks,
          [slideId]: { past, future: [] },
        },
      };
    });
  },

  undo: (slideId) => {
    const doc = useDocumentStore.getState();
    const slide = doc.slidesById[slideId];
    const stack = get().stacks[slideId];
    if (!slide || !stack || stack.past.length === 0) return false;
    const prev = stack.past[stack.past.length - 1];
    if (!prev) return false;
    const current = slide.wireframe ?? createEmptyWireframeScene();
    doc.setSlideWireframe(slideId, prev);
    set((state) => ({
      stacks: {
        ...state.stacks,
        [slideId]: {
          past: stack.past.slice(0, -1),
          future: [...stack.future, current],
        },
      },
    }));
    return true;
  },

  redo: (slideId) => {
    const doc = useDocumentStore.getState();
    const slide = doc.slidesById[slideId];
    const stack = get().stacks[slideId];
    if (!slide || !stack || stack.future.length === 0) return false;
    const next = stack.future[stack.future.length - 1];
    if (!next) return false;
    const current = slide.wireframe ?? createEmptyWireframeScene();
    doc.setSlideWireframe(slideId, next);
    set((state) => ({
      stacks: {
        ...state.stacks,
        [slideId]: {
          past: [...stack.past, current],
          future: stack.future.slice(0, -1),
        },
      },
    }));
    return true;
  },

  clear: (slideId) => {
    set((state) => ({
      stacks: Object.fromEntries(
        Object.entries(state.stacks).filter(([key]) => key !== slideId),
      ),
    }));
  },
}));

export function commitWireframeChange(
  slideId: string,
  updater: (scene: WireframeScene) => WireframeScene,
  recordHistory = true,
): void {
  const doc = useDocumentStore.getState();
  const slide = doc.slidesById[slideId];
  if (!slide) return;
  const before = slide.wireframe ?? createEmptyWireframeScene();
  const after = updater(before);
  if (after === before) return;
  if (recordHistory) {
    useWireframeHistory.getState().pushSnapshot(slideId, before);
  }
  doc.setSlideWireframe(slideId, after);
}
