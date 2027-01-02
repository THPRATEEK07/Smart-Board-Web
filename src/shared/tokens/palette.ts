export interface InkSwatch {
  readonly id: string;
  readonly label: string;
  readonly hex: string;
}

export interface ThicknessPreset {
  readonly id: 'thin' | 'medium' | 'thick';
  readonly label: string;
  /** Stroke width in slide units (1920x1080 space). */
  readonly width: number;
}

export interface BoardBackgroundPreset {
  readonly id: 'white' | 'black' | 'green';
  readonly label: string;
  readonly hex: string;
}

/**
 * Eight high-contrast, projector-friendly ink swatches shown first in Properties.
 */
export const INK_SWATCHES: readonly InkSwatch[] = [
  { id: 'black', label: 'Black', hex: '#1B2028' },
  { id: 'blue', label: 'Blue', hex: '#1D5CD7' },
  { id: 'red', label: 'Red', hex: '#C62828' },
  { id: 'green', label: 'Green', hex: '#1E7A46' },
  { id: 'orange', label: 'Orange', hex: '#D96B00' },
  { id: 'purple', label: 'Purple', hex: '#6D28D9' },
  { id: 'teal', label: 'Teal', hex: '#0F766E' },
  { id: 'white', label: 'White', hex: '#FFFFFF' },
] as const;

export const MIN_STROKE_WIDTH = 1;
export const MAX_STROKE_WIDTH = 60;
export const SLIDER_MAX_POS = 1000;

export const THICKNESS_PRESETS: readonly ThicknessPreset[] = [
  { id: 'thin', label: 'Thin', width: 2 },
  { id: 'medium', label: 'Medium', width: 5 },
  { id: 'thick', label: 'Thick', width: 12 },
] as const;

export const ERASER_MIN_SIZE = 4;
export const ERASER_MAX_SIZE = 120;

export const ERASER_PRESETS: readonly ThicknessPreset[] = [
  { id: 'thin', label: 'Small', width: 14 },
  { id: 'medium', label: 'Medium', width: 28 },
  { id: 'thick', label: 'Large', width: 56 },
] as const;

/**
 * Non-linear slider curve giving finer control at the thin end:
 * t = pos / 1000 -> min + (max - min) * t^2
 * For 1..60: slider 0..500 covers ~1..15.75 (half the track for fine ink!).
 */
export function sliderPosToWidth(
  pos: number,
  min = MIN_STROKE_WIDTH,
  max = MAX_STROKE_WIDTH,
): number {
  const t = Math.max(0, Math.min(1, pos / SLIDER_MAX_POS));
  const raw = min + (max - min) * t * t;
  // Use 0.5 precision below 10 for super fine pen feel; whole units above 10.
  const rounded = raw < 10 ? Math.round(raw * 2) / 2 : Math.round(raw);
  return Math.max(min, Math.min(max, rounded));
}

export function widthToSliderPos(
  width: number,
  min = MIN_STROKE_WIDTH,
  max = MAX_STROKE_WIDTH,
): number {
  const clamped = Math.max(min, Math.min(max, width));
  const t = Math.sqrt((clamped - min) / Math.max(0.0001, max - min));
  return Math.round(t * SLIDER_MAX_POS);
}

export const BOARD_BACKGROUNDS: readonly BoardBackgroundPreset[] = [
  { id: 'white', label: 'White', hex: '#FFFFFF' },
  { id: 'black', label: 'Black', hex: '#17191C' },
  { id: 'green', label: 'Chalkboard green', hex: '#1F4A36' },
] as const;

export const DEFAULT_INK_COLOR = '#1B2028';
export const DEFAULT_STROKE_WIDTH = 5;
export const DEFAULT_BACKGROUND_COLOR = '#FFFFFF';
