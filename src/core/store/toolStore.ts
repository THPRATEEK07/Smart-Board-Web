import { create } from 'zustand';
import type { StrokeTool, TextFontId } from '../model';
import { DEFAULT_INK_COLOR, DEFAULT_STROKE_WIDTH } from '../../shared/tokens/palette';

export type ActiveTool = 'pen' | 'eraser' | 'select' | 'hand' | 'laser' | 'text' | 'polygon';
export type SelectionMode = 'box' | 'lasso';
export type EraserMode = 'stroke' | 'partial';

export interface TextStyleDefaults {
  fontSize: number;
  fontFamily: TextFontId;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'left' | 'center' | 'right';
}

const TEXT_STYLE_STORAGE_KEY = 'sb_text_style_v1';

const DEFAULT_TEXT_STYLE: TextStyleDefaults = {
  fontSize: 40,
  fontFamily: 'atkinson',
  color: DEFAULT_INK_COLOR,
  bold: false,
  italic: false,
  underline: false,
  align: 'left',
};

function loadSavedTextStyle(): TextStyleDefaults {
  try {
    const raw = window.localStorage.getItem(TEXT_STYLE_STORAGE_KEY);
    if (!raw) return DEFAULT_TEXT_STYLE;
    const parsed = JSON.parse(raw) as Partial<TextStyleDefaults>;
    return {
      fontSize:
        typeof parsed.fontSize === 'number' && parsed.fontSize >= 8 && parsed.fontSize <= 400
          ? parsed.fontSize
          : DEFAULT_TEXT_STYLE.fontSize,
      fontFamily: parsed.fontFamily ?? DEFAULT_TEXT_STYLE.fontFamily,
      color: typeof parsed.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.color)
        ? parsed.color
        : DEFAULT_TEXT_STYLE.color,
      bold: Boolean(parsed.bold),
      italic: Boolean(parsed.italic),
      underline: Boolean(parsed.underline),
      align:
        parsed.align === 'center' || parsed.align === 'right' || parsed.align === 'left'
          ? parsed.align
          : 'left',
    };
  } catch {
    return DEFAULT_TEXT_STYLE;
  }
}

function saveTextStyle(style: TextStyleDefaults): void {
  try {
    window.localStorage.setItem(TEXT_STYLE_STORAGE_KEY, JSON.stringify(style));
  } catch {
    // Ignore storage restrictions
  }
}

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
  textStyle: TextStyleDefaults;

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
  updateTextStyle: (patch: Partial<TextStyleDefaults>) => void;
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
  textStyle: loadSavedTextStyle(),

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
  updateTextStyle: (patch) =>
    set((state) => {
      const next: TextStyleDefaults = {
        ...state.textStyle,
        ...patch,
        fontSize:
          patch.fontSize !== undefined
            ? Math.min(400, Math.max(8, Math.round(patch.fontSize)))
            : state.textStyle.fontSize,
      };
      saveTextStyle(next);
      return { textStyle: next };
    }),
}));
