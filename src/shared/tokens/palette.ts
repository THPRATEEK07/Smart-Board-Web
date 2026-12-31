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

export const THICKNESS_PRESETS: readonly ThicknessPreset[] = [
  { id: 'thin', label: 'Thin', width: 6 },
  { id: 'medium', label: 'Medium', width: 12 },
  { id: 'thick', label: 'Thick', width: 24 },
] as const;

export const BOARD_BACKGROUNDS: readonly BoardBackgroundPreset[] = [
  { id: 'white', label: 'White', hex: '#FFFFFF' },
  { id: 'black', label: 'Black', hex: '#17191C' },
  { id: 'green', label: 'Chalkboard green', hex: '#1F4A36' },
] as const;

export const DEFAULT_INK_COLOR = '#1B2028';
export const DEFAULT_STROKE_WIDTH = 12;
export const DEFAULT_BACKGROUND_COLOR = '#FFFFFF';
