import { describe, expect, it } from 'vitest';
import {
  DARK_FALLBACK_INK,
  LIGHT_FALLBACK_INK,
  getContrastRatio,
  getReadableDefaultInk,
  getVisibleInkSwatches,
  resolveVisibleStrokeColor,
} from './contrast';

describe('ink contrast helpers', () => {
  it('computes high contrast between black and white', () => {
    expect(getContrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(getContrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 3);
  });

  it('picks readable default ink for white, black, and chalkboard green pages', () => {
    expect(getReadableDefaultInk('#FFFFFF')).toBe(DARK_FALLBACK_INK);
    expect(getReadableDefaultInk('#17191C')).toBe(LIGHT_FALLBACK_INK);
    expect(getReadableDefaultInk('#1F4A36')).toBe(LIGHT_FALLBACK_INK);
  });

  it('hides swatches that match or blend into the current page background', () => {
    const onWhite = getVisibleInkSwatches('#FFFFFF').map((s) => s.id);
    expect(onWhite).not.toContain('white');
    expect(onWhite).toContain('black');

    const onBlack = getVisibleInkSwatches('#17191C').map((s) => s.id);
    expect(onBlack).not.toContain('black');
    expect(onBlack).toContain('white');

    const onGreen = getVisibleInkSwatches('#1F4A36').map((s) => s.id);
    expect(onGreen).toContain('white');
    expect(onGreen).not.toContain('black');
  });

  it('remaps invisible existing strokes without hiding them', () => {
    expect(resolveVisibleStrokeColor('#1B2028', '#17191C')).toBe(LIGHT_FALLBACK_INK);
    expect(resolveVisibleStrokeColor('#FFFFFF', '#FFFFFF')).toBe(DARK_FALLBACK_INK);
    expect(resolveVisibleStrokeColor('#1D5CD7', '#FFFFFF')).toBe('#1D5CD7');
    expect(resolveVisibleStrokeColor('#1F4A36', '#1F4A36')).toBe(LIGHT_FALLBACK_INK);
  });
});
