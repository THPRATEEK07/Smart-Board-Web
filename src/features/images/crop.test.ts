import { describe, expect, it } from 'vitest';
import {
  createDefaultProject,
  parseProjectDocument,
  type BoardImageElement,
} from '../../core/model';
import { parseBackupAsNewCopy } from '../../core/persistence/backup';
import { cloneElementsWithOffset } from '../selection/clipboardStore';
import {
  applyCropHandleDrag,
  applyCropToImageElement,
  clampCrop,
  DEFAULT_IMAGE_CROP,
  isFullCrop,
  MIN_CROP_FRACTION,
} from './cropGeometry';

function makeImage(overrides?: Partial<BoardImageElement>): BoardImageElement {
  return {
    id: 'img-1',
    type: 'image',
    assetId: 'asset-1',
    x: 200,
    y: 100,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    width: 400,
    height: 300,
    ...overrides,
  };
}

describe('image crop geometry and persistence', () => {
  it('validates crop bounds in schema and keeps legacy uncropped images valid', () => {
    const legacy = createDefaultProject('Legacy');
    legacy.slides[0]?.elements.push(makeImage());
    expect(parseProjectDocument(legacy).ok).toBe(true);

    const cropped = createDefaultProject('Cropped');
    cropped.slides[0]?.elements.push(
      makeImage({ crop: { x: 0.1, y: 0.2, width: 0.5, height: 0.6 } }),
    );
    expect(parseProjectDocument(cropped).ok).toBe(true);

    const invalid = createDefaultProject('Invalid');
    invalid.slides[0]?.elements.push(
      makeImage({ crop: { x: 0.8, y: 0, width: 0.5, height: 0.5 } }),
    );
    expect(parseProjectDocument(invalid).ok).toBe(false);
  });

  it('clamps crop boxes and enforces minimum size across edge and corner drags', () => {
    expect(isFullCrop(undefined)).toBe(true);
    expect(isFullCrop(DEFAULT_IMAGE_CROP)).toBe(true);
    expect(isFullCrop({ x: 0.1, y: 0, width: 0.9, height: 1 })).toBe(false);

    const dragged = applyCropHandleDrag(DEFAULT_IMAGE_CROP, 'nw', 0.25, 0.2);
    expect(dragged.x).toBeCloseTo(0.25, 5);
    expect(dragged.y).toBeCloseTo(0.2, 5);
    expect(dragged.width).toBeCloseTo(0.75, 5);
    expect(dragged.height).toBeCloseTo(0.8, 5);

    const collapsed = applyCropHandleDrag(DEFAULT_IMAGE_CROP, 'e', -2, 0);
    expect(collapsed.width).toBeCloseTo(MIN_CROP_FRACTION, 5);

    const clamped = clampCrop({ x: -0.2, y: 0.9, width: 1.5, height: 0.4 });
    expect(clamped.x).toBe(0);
    expect(clamped.width).toBe(1);
    expect(clamped.y + clamped.height).toBeCloseTo(1, 5);
  });

  it('anchors cropped images cleanly across rotation, scale, re-crop, and reset', () => {
    const original = makeImage({ x: 100, y: 200, width: 400, height: 300, rotation: 90, scaleX: 1.5, scaleY: 2 });
    const firstCrop = { x: 0.25, y: 0.1, width: 0.5, height: 0.6 };

    const applied = applyCropToImageElement(original, firstCrop);
    // Rotated 90° CW: local +x maps to world +y, local +y maps to world -x
    // dlx = 100 * 1.5 = 150 -> dy = +150; dly = 30 * 2 = 60 -> dx = -60
    expect(applied.x).toBeCloseTo(40, 4);
    expect(applied.y).toBeCloseTo(350, 4);
    expect(applied.width).toBeCloseTo(200, 4);
    expect(applied.height).toBeCloseTo(180, 4);
    expect(applied.crop).toEqual(firstCrop);

    const croppedEl = { ...original, ...applied };
    const reset = applyCropToImageElement(croppedEl, DEFAULT_IMAGE_CROP);
    expect(reset.x).toBeCloseTo(original.x, 4);
    expect(reset.y).toBeCloseTo(original.y, 4);
    expect(reset.width).toBeCloseTo(original.width, 4);
    expect(reset.height).toBeCloseTo(original.height, 4);
    expect(reset.crop).toBeUndefined();
  });

  it('deep-clones crop in clipboard copies and preserves crop in backup copies', () => {
    const img = makeImage({ crop: { x: 0.1, y: 0.15, width: 0.6, height: 0.5 } });
    const [cloned] = cloneElementsWithOffset([img]);
    expect(cloned?.type).toBe('image');
    if (cloned?.type === 'image') {
      expect(cloned.crop).toEqual(img.crop);
      expect(cloned.crop).not.toBe(img.crop);
    }

    const doc = createDefaultProject('With crop');
    doc.slides[0]?.elements.push(img);
    doc.assets = [
      {
        id: 'asset-1',
        mimeType: 'image/png',
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      },
    ];
    const parsed = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const savedImg = parsed.data.slides[0]?.elements[0];
    expect(savedImg?.type).toBe('image');
    if (savedImg?.type === 'image') {
      expect(savedImg.crop).toEqual(img.crop);
    }
  });
});
