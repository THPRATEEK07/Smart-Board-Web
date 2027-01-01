import { describe, expect, it } from 'vitest';
import {
  applyAlphaMask,
  computeSimpleMask,
  detectBackdropColor,
  paintMaskCircle,
} from './simpleBgRemove';

describe('Simple background removal & mask brushes', () => {
  it('removes white background pixels while preserving foreground subject', () => {
    // 4x4 RGBA image: white background, red 2x2 square in the centre
    const w = 4;
    const h = 4;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const idx = (y * w + x) * 4;
        const isSubject = x >= 1 && x <= 2 && y >= 1 && y <= 2;
        rgba[idx] = isSubject ? 220 : 255;
        rgba[idx + 1] = isSubject ? 30 : 255;
        rgba[idx + 2] = isSubject ? 30 : 255;
        rgba[idx + 3] = 255;
      }
    }

    const bg = detectBackdropColor(rgba, w, h);
    expect(bg).toEqual({ r: 255, g: 255, b: 255 });

    const mask = computeSimpleMask(rgba, w, h, 30);
    // Corner pixel removed (alpha 0)
    expect(mask[0]).toBe(0);
    // Centre subject pixel kept opaque (alpha 255)
    expect(mask[5]).toBe(255);

    const out = applyAlphaMask(rgba, mask);
    expect(out[3]).toBe(0);
    expect(out[5 * 4 + 3]).toBe(255);
  });

  it('supports erase and restore brush edits directly on the alpha mask', () => {
    const mask = new Uint8Array(100).fill(255);
    paintMaskCircle(mask, 10, 10, 5, 5, 2, 'erase');
    expect(mask[5 * 10 + 5]).toBe(0);
    paintMaskCircle(mask, 10, 10, 5, 5, 2, 'restore');
    expect(mask[5 * 10 + 5]).toBe(255);
  });

  it('keeps full image opaque at strength 0', () => {
    const rgba = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]);
    const mask = computeSimpleMask(rgba, 2, 1, 0);
    expect(Array.from(mask)).toEqual([255, 255]);
  });
});
