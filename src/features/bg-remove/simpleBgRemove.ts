/**
 * Pure pixel-level background removal for plain or white backgrounds.
 * Samples the four corners to detect the backdrop colour (falling back to white
 * if corners disagree) and applies smooth distance-based alpha feathering.
 */
export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function detectBackdropColor(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): RgbColor {
  const sampleOffsets: Array<[number, number]> = [
    [0, 0],
    [Math.max(0, width - 1), 0],
    [0, Math.max(0, height - 1)],
    [Math.max(0, width - 1), Math.max(0, height - 1)],
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  for (const [x, y] of sampleOffsets) {
    const idx = (y * width + x) * 4;
    const a = pixels[idx + 3] ?? 255;
    if (a < 128) continue;
    rSum += pixels[idx] ?? 255;
    gSum += pixels[idx + 1] ?? 255;
    bSum += pixels[idx + 2] ?? 255;
    count += 1;
  }
  if (count === 0) return { r: 255, g: 255, b: 255 };
  return {
    r: Math.round(rSum / count),
    g: Math.round(gSum / count),
    b: Math.round(bSum / count),
  };
}

/**
 * Generates an alpha mask (`0..255` per pixel) using colour distance from the
 * detected backdrop colour. `strength` ranges from `0` (keep everything) to `100`
 * (aggressive background removal).
 */
export function computeSimpleMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  strength: number,
  targetColor?: RgbColor,
): Uint8Array {
  const bg = targetColor ?? detectBackdropColor(rgba, width, height);
  const clamped = Math.max(0, Math.min(100, strength));
  const mask = new Uint8Array(width * height);

  if (clamped === 0) {
    for (let i = 0; i < mask.length; i += 1) {
      mask[i] = rgba[i * 4 + 3] ?? 255;
    }
    return mask;
  }

  // Max Euclidean RGB distance is ~441.67. Map 1..100 cleanly into 10..210.
  const hardThreshold = 8 + clamped * 1.65;
  const featherBand = Math.max(12, clamped * 0.45);
  const softLimit = hardThreshold + featherBand;

  for (let i = 0; i < mask.length; i += 1) {
    const p = i * 4;
    const origA = rgba[p + 3] ?? 255;
    if (origA === 0) {
      mask[i] = 0;
      continue;
    }
    const dr = (rgba[p] ?? 0) - bg.r;
    const dg = (rgba[p + 1] ?? 0) - bg.g;
    const db = (rgba[p + 2] ?? 0) - bg.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    if (dist <= hardThreshold) {
      mask[i] = 0;
    } else if (dist >= softLimit) {
      mask[i] = origA;
    } else {
      const t = (dist - hardThreshold) / featherBand;
      mask[i] = Math.round(origA * t);
    }
  }
  return mask;
}

/**
 * Applies a grayscale alpha mask (`0..255` per pixel) onto a copy of the source RGBA buffer.
 */
export function applyAlphaMask(
  sourceRgba: Uint8ClampedArray,
  mask: Uint8Array,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(sourceRgba);
  for (let i = 0; i < mask.length; i += 1) {
    const origA = sourceRgba[i * 4 + 3] ?? 255;
    const m = mask[i] ?? 255;
    out[i * 4 + 3] = Math.min(origA, m);
  }
  return out;
}

/**
 * Paints a circular erase (`0`) or restore (`255`) stroke directly onto the alpha mask.
 */
export function paintMaskCircle(
  mask: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  mode: 'erase' | 'restore',
): void {
  const r = Math.max(1, radius);
  const r2 = r * r;
  const targetVal = mode === 'erase' ? 0 : 255;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(height - 1, Math.ceil(cy + r));

  for (let y = y0; y <= y1; y += 1) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - cx;
      if (dx * dx + dy * dy <= r2) {
        mask[y * width + x] = targetVal;
      }
    }
  }
}
