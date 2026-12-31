import type { BoardImageElement, ImageCrop } from '../../core/model';

export const DEFAULT_IMAGE_CROP: ImageCrop = { x: 0, y: 0, width: 1, height: 1 };
export const MIN_CROP_FRACTION = 0.05;
const FULL_CROP_EPS = 0.002;

export type CropHandle = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'se' | 'sw';

/** Returns true when the crop covers effectively the full original image. */
export function isFullCrop(crop?: ImageCrop | null): boolean {
  if (!crop) return true;
  return (
    crop.x <= FULL_CROP_EPS &&
    crop.y <= FULL_CROP_EPS &&
    crop.width >= 1 - FULL_CROP_EPS &&
    crop.height >= 1 - FULL_CROP_EPS
  );
}

/** Clamps a normalized crop box safely inside [0..1] with a minimum size. */
export function clampCrop(crop: ImageCrop): ImageCrop {
  const width = Math.max(MIN_CROP_FRACTION, Math.min(1, crop.width));
  const height = Math.max(MIN_CROP_FRACTION, Math.min(1, crop.height));
  const x = Math.max(0, Math.min(1 - width, crop.x));
  const y = Math.max(0, Math.min(1 - height, crop.y));
  return { x, y, width, height };
}

/**
 * Applies a normalized drag delta (dx, dy in [0..1] of the full image)
 * to one of the 8 edge or corner crop handles.
 */
export function applyCropHandleDrag(
  start: ImageCrop,
  handle: CropHandle,
  dx: number,
  dy: number,
): ImageCrop {
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;

  if (handle.includes('w')) {
    left = Math.max(0, Math.min(right - MIN_CROP_FRACTION, start.x + dx));
  }
  if (handle.includes('e')) {
    right = Math.min(1, Math.max(left + MIN_CROP_FRACTION, start.x + start.width + dx));
  }
  if (handle.includes('n')) {
    top = Math.max(0, Math.min(bottom - MIN_CROP_FRACTION, start.y + dy));
  }
  if (handle.includes('s')) {
    bottom = Math.min(1, Math.max(top + MIN_CROP_FRACTION, start.y + start.height + dy));
  }

  return clampCrop({
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  });
}

/**
 * Computes updated element geometry when applying or resetting a non-destructive
 * crop so the visible region stays anchored in place even when rotated or scaled.
 */
export function applyCropToImageElement(
  element: BoardImageElement,
  nextCrop: ImageCrop,
): Pick<BoardImageElement, 'x' | 'y' | 'width' | 'height' | 'crop'> {
  const oldCrop = element.crop ? clampCrop(element.crop) : DEFAULT_IMAGE_CROP;
  const clampedNext = clampCrop(nextCrop);
  const full = isFullCrop(clampedNext);
  const targetCrop = full ? DEFAULT_IMAGE_CROP : clampedNext;

  const fullW = element.width / oldCrop.width;
  const fullH = element.height / oldCrop.height;

  const dlx = (targetCrop.x - oldCrop.x) * fullW;
  const dly = (targetCrop.y - oldCrop.y) * fullH;

  const rad = (element.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const x = element.x + dlx * element.scaleX * cos - dly * element.scaleY * sin;
  const y = element.y + dlx * element.scaleX * sin + dly * element.scaleY * cos;
  const width = Math.max(1, fullW * targetCrop.width);
  const height = Math.max(1, fullH * targetCrop.height);

  return {
    x,
    y,
    width,
    height,
    crop: full ? undefined : targetCrop,
  };
}
