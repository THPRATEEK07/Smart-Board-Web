import { INK_SWATCHES, type InkSwatch } from './palette';

export const MIN_VISIBLE_CONTRAST_RATIO = 2.0;
export const DARK_FALLBACK_INK = '#1B2028';
export const LIGHT_FALLBACK_INK = '#FFFFFF';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseHexColor(hex: string): Rgb | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length !== 6 && cleaned.length !== 8) return null;
  const r = Number.parseInt(cleaned.slice(0, 2), 16);
  const g = Number.parseInt(cleaned.slice(2, 4), 16);
  const b = Number.parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return { r, g, b };
}

function srgbToLinear(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (!rgb) return 1;
  return (
    0.2126 * srgbToLinear(rgb.r) +
    0.7152 * srgbToLinear(rgb.g) +
    0.0722 * srgbToLinear(rgb.b)
  );
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isDarkColor(hex: string): boolean {
  return getRelativeLuminance(hex) < 0.35;
}

/**
 * Picks a readable default ink colour for the given page background.
 */
export function getReadableDefaultInk(backgroundColor: string): string {
  return isDarkColor(backgroundColor) ? LIGHT_FALLBACK_INK : DARK_FALLBACK_INK;
}

/**
 * Returns only swatches that remain clearly visible on the given page background.
 */
export function getVisibleInkSwatches(
  backgroundColor: string,
  swatches: readonly InkSwatch[] = INK_SWATCHES,
): InkSwatch[] {
  return swatches.filter(
    (swatch) =>
      getContrastRatio(swatch.hex, backgroundColor) >= MIN_VISIBLE_CONTRAST_RATIO,
  );
}

/**
 * Non-destructive contrast safeguard for rendering strokes on canvas, thumbnails,
 * and exports. If a stored stroke colour blends into the page background, return
 * high-contrast ink without altering the underlying saved colour.
 */
export function resolveVisibleStrokeColor(
  strokeColor: string,
  backgroundColor: string,
): string {
  const ratio = getContrastRatio(strokeColor, backgroundColor);
  if (ratio >= MIN_VISIBLE_CONTRAST_RATIO) {
    return strokeColor;
  }
  return getReadableDefaultInk(backgroundColor);
}
