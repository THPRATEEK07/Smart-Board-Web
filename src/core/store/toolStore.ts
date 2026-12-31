import { create } from 'zustand';
import { DEFAULT_INK_COLOR, DEFAULT_STROKE_WIDTH } from '../../shared/tokens/palette';

export type ActiveTool = 'pen' | 'eraser' | 'hand';

export interface ToolState {
  activeTool: ActiveTool;
  color: string;
  strokeWidth: number;
  opacity: number;

  setActiveTool: (tool: ActiveTool) => void;
  setColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setOpacity: (opacity: number) => void;
}

export const useToolStore = create<ToolState>((set) => ({
  activeTool: 'hand',
  color: DEFAULT_INK_COLOR,
  strokeWidth: DEFAULT_STROKE_WIDTH,
  opacity: 1,

  setActiveTool: (activeTool) => set({ activeTool }),
  setColor: (color) => set({ color }),
  setStrokeWidth: (strokeWidth) => {
    if (strokeWidth > 0) set({ strokeWidth });
  },
  setOpacity: (opacity) => {
    const clamped = Math.min(1, Math.max(0.1, opacity));
    set({ opacity: clamped });
  },
}));
