import { create } from 'zustand';
import type { StrokeTool } from '../model';
import { DEFAULT_INK_COLOR, DEFAULT_STROKE_WIDTH } from '../../shared/tokens/palette';

export type ActiveTool = 'pen' | 'eraser' | 'select' | 'hand' | 'laser' | 'text' | 'polygon';
export type SelectionMode = 'box' | 'lasso';
export type EraserMode = 'stroke' | 'partial';

export interface ToolState {
  activeTool: ActiveTool;
  writingTool: StrokeTool;
  selectionMode: SelectionMode;
  eraserMode: EraserMode;
  eraserSize: number;
  drawWithFinger: boolean;
  fingerModeManuallySet: boolean;
  color: string;
  strokeWidth: number;
  opacity: number;
  shapeFillColor: string | null;
  shapeFillOpacity: number;

  setActiveTool: (tool: ActiveTool) => void;
  setWritingTool: (tool: StrokeTool) => void;
  setSelectionMode: (mode: SelectionMode) => void;
  setEraserMode: (mode: EraserMode) => void;
  setEraserSize: (size: number) => void;
  setDrawWithFinger: (allow: boolean, manual?: boolean) => void;
  setColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setOpacity: (opacity: number) => void;
  setShapeFillColor: (color: string | null) => void;
  setShapeFillOpacity: (opacity: number) => void;
}

export const DEFAULT_SHAPE_FILL_OPACITY = 0.35;

export const useToolStore = create<ToolState>((set) => ({
  activeTool: 'pen',
  writingTool: 'pen',
  selectionMode: 'box',
  eraserMode: 'stroke',
  eraserSize: 28,
  drawWithFinger: true,
  fingerModeManuallySet: false,
  color: DEFAULT_INK_COLOR,
  strokeWidth: DEFAULT_STROKE_WIDTH,
  opacity: 1,
  shapeFillColor: null,
  shapeFillOpacity: DEFAULT_SHAPE_FILL_OPACITY,

  setActiveTool: (activeTool) => set({ activeTool }),
  setWritingTool: (writingTool) =>
    set((state) => {
      // Friendly defaults when switching into/out of highlighter so users don't get opaque blocks.
      if (writingTool === 'highlighter' && state.writingTool !== 'highlighter') {
        return {
          writingTool,
          activeTool: 'pen',
          opacity: state.opacity > 0.65 ? 0.38 : state.opacity,
        };
      }
      if (writingTool !== 'highlighter' && state.writingTool === 'highlighter') {
        return {
          writingTool,
          activeTool: 'pen',
          opacity: state.opacity < 0.5 ? 1 : state.opacity,
        };
      }
      return { writingTool, activeTool: 'pen' };
    }),
  setSelectionMode: (selectionMode) => set({ selectionMode }),
  setEraserMode: (eraserMode) => set({ eraserMode }),
  setEraserSize: (eraserSize) => {
    const clamped = Math.min(120, Math.max(8, eraserSize));
    set({ eraserSize: clamped });
  },
  setDrawWithFinger: (drawWithFinger, manual = true) =>
    set((state) => ({
      drawWithFinger,
      fingerModeManuallySet: manual ? true : state.fingerModeManuallySet,
    })),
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
