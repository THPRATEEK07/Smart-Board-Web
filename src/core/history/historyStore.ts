import { applyPatches, enablePatches, produceWithPatches, type Patch } from 'immer';
import { create } from 'zustand';
import type { BoardElement } from '../model';
import { useDocumentStore } from '../store';

enablePatches();

export const MAX_HISTORY_STEPS = 100;

export interface HistoryEntry {
  patches: Patch[];
  inversePatches: Patch[];
}

export interface SlideHistory {
  undo: HistoryEntry[];
  redo: HistoryEntry[];
}

export interface HistoryState {
  bySlideId: Record<string, SlideHistory>;
  pushEntry: (slideId: string, entry: HistoryEntry) => void;
  popUndo: (slideId: string) => HistoryEntry | null;
  popRedo: (slideId: string) => HistoryEntry | null;
  clearSlideHistory: (slideId: string) => void;
  resetAllHistory: () => void;
}

const EMPTY_HISTORY: SlideHistory = { undo: [], redo: [] };

export const useHistoryStore = create<HistoryState>((set, get) => ({
  bySlideId: {},

  pushEntry: (slideId, entry) => {
    if (entry.patches.length === 0 && entry.inversePatches.length === 0) return;
    set((state) => {
      const current = state.bySlideId[slideId] ?? EMPTY_HISTORY;
      const nextUndo = [...current.undo, entry];
      const cappedUndo =
        nextUndo.length > MAX_HISTORY_STEPS
          ? nextUndo.slice(nextUndo.length - MAX_HISTORY_STEPS)
          : nextUndo;
      return {
        bySlideId: {
          ...state.bySlideId,
          [slideId]: { undo: cappedUndo, redo: [] },
        },
      };
    });
  },

  popUndo: (slideId) => {
    const current = get().bySlideId[slideId];
    if (!current || current.undo.length === 0) return null;
    const entry = current.undo[current.undo.length - 1];
    if (!entry) return null;
    set((state) => ({
      bySlideId: {
        ...state.bySlideId,
        [slideId]: {
          undo: current.undo.slice(0, -1),
          redo: [...current.redo, entry].slice(-MAX_HISTORY_STEPS),
        },
      },
    }));
    return entry;
  },

  popRedo: (slideId) => {
    const current = get().bySlideId[slideId];
    if (!current || current.redo.length === 0) return null;
    const entry = current.redo[current.redo.length - 1];
    if (!entry) return null;
    set((state) => ({
      bySlideId: {
        ...state.bySlideId,
        [slideId]: {
          undo: [...current.undo, entry].slice(-MAX_HISTORY_STEPS),
          redo: current.redo.slice(0, -1),
        },
      },
    }));
    return entry;
  },

  clearSlideHistory: (slideId) => {
    set((state) => ({
      bySlideId: Object.fromEntries(
        Object.entries(state.bySlideId).filter(([id]) => id !== slideId),
      ),
    }));
  },

  resetAllHistory: () => set({ bySlideId: {} }),
}));

/**
 * Mutates a slide's elements with Immer patches and records one undo step.
 */
export function commitSlideElementsChange(
  slideId: string,
  recipe: (draft: BoardElement[]) => void,
): void {
  const slide = useDocumentStore.getState().slidesById[slideId];
  if (!slide) return;
  const [nextElements, patches, inversePatches] = produceWithPatches(
    slide.elements,
    recipe,
  );
  if (patches.length === 0) return;
  useDocumentStore.getState().replaceSlideElements(slideId, nextElements);
  useHistoryStore.getState().pushEntry(slideId, { patches, inversePatches });
}

/**
 * Records a completed batch edit (e.g. erasing multiple strokes in one drag)
 * as a single undo step comparing previous and current element arrays.
 */
export function recordElementsSnapshotEntry(
  slideId: string,
  previousElements: BoardElement[],
  nextElements: BoardElement[],
): void {
  if (previousElements === nextElements) return;
  const [, patches, inversePatches] = produceWithPatches(
    previousElements,
    () => nextElements,
  );
  useHistoryStore.getState().pushEntry(slideId, { patches, inversePatches });
}

export function undoCurrentSlide(slideId: string): boolean {
  const slide = useDocumentStore.getState().slidesById[slideId];
  if (!slide) return false;
  const entry = useHistoryStore.getState().popUndo(slideId);
  if (!entry) return false;
  const previous = applyPatches(slide.elements, entry.inversePatches);
  useDocumentStore.getState().replaceSlideElements(slideId, previous);
  return true;
}

export function redoCurrentSlide(slideId: string): boolean {
  const slide = useDocumentStore.getState().slidesById[slideId];
  if (!slide) return false;
  const entry = useHistoryStore.getState().popRedo(slideId);
  if (!entry) return false;
  const next = applyPatches(slide.elements, entry.patches);
  useDocumentStore.getState().replaceSlideElements(slideId, next);
  return true;
}
