import { create } from 'zustand';

export interface SelectionState {
  selectedIds: string[];
  setSelection: (ids: readonly string[]) => void;
  selectOnly: (id: string) => void;
  clearSelection: () => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedIds: [],
  setSelection: (ids) => set({ selectedIds: Array.from(new Set(ids)) }),
  selectOnly: (id) => set({ selectedIds: [id] }),
  clearSelection: () => set({ selectedIds: [] }),
}));
