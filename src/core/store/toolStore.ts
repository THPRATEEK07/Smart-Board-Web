import { create } from 'zustand';
import { DEFAULT_INK_COLOR, DEFAULT_STROKE_WIDTH } from '../../shared/tokens/palette';

export type ActiveTool = 'pen' | 'eraser' | 'select' | 'hand';
export type SelectionMode = 'box' | 'lasso';

export interface ToolState {
  activeTool: ActiveTool;
  selectionMode: SelectionMode;
  color: string;
  strokeWidth: number;
  opacity: number;
  shapeFillColor: string | null;
  shapeFillOpacity: number;

  setActiveTool: (tool: ActiveTool) => void;
  setSelectionMode: (mode: SelectionMode) => void;
  setColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setOpacity: (opacity: number) => void;
  setShapeFillColor: (color: string | null) => void;
  setShapeFillOpacity: (opacity: number) => void;
}

export const DEFAULT_SHAPE_FILL_OPACITY = 0.35;

export const useToolStore = create<ToolState>((set) => ({
  activeTool: 'pen',
  selectionMode: 'box',
  color: DEFAULT_INK_COLOR,
  strokeWidth: DEFAULT_STROKE_WIDTH,
  opacity: 1,
  shapeFillColor: null,
  shapeFillOpacity: DEFAULT_SHAPE_FILL_OPACITY,

  setActiveTool: (activeTool) => set({ activeTool }),
  setSelectionMode: (selectionMode) => set({ selectionMode }),
  setColor: (color) => set({ color }),
  setStrokeWidth: (strokeWidth) => {
    if (strokeWidth > 0) set({ strokeWidth });
  },
  setOpacity: (opacity) => {
    const clamped = Math.min(1, Math.max(0.1, opacity));
    set({ opacity: clamped });
  },
  setShapeFillColor: (shapeFillColor) => set({ shapeFillColor }),
  setShapeFillOpacity: (shapeFillOpacity) => {
    const clamped = Math.min(1, Math.max(0.1, shapeFillOpacity));
    set({ shapeFillOpacity: clamped });
  },
}));
