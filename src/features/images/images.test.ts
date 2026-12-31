import { describe, expect, it } from 'vitest';
import { createDefaultProject, type BoardImageElement } from '../../core/model';
import { parseBackupAsNewCopy } from '../../core/persistence/backup';
import { isSupportedImageFile, processImageFile } from './imageProcessor';

describe('images feature', () => {
  it('accepts PNG, JPG, WebP, GIF, and SVG and rejects unsupported types', async () => {
    expect(isSupportedImageFile({ name: 'diagram.png', type: 'image/png' })).toBe(true);
    expect(isSupportedImageFile({ name: 'photo.jpg', type: 'image/jpeg' })).toBe(true);
    expect(isSupportedImageFile({ name: 'pic.webp', type: 'image/webp' })).toBe(true);
    expect(isSupportedImageFile({ name: 'anim.gif', type: 'image/gif' })).toBe(true);
    expect(isSupportedImageFile({ name: 'icon.svg', type: 'image/svg+xml' })).toBe(true);

    expect(isSupportedImageFile({ name: 'notes.pdf', type: 'application/pdf' })).toBe(
      false,
    );
    expect(isSupportedImageFile({ name: 'doc.txt', type: 'text/plain' })).toBe(false);

    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    const result = await processImageFile(badFile);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/PNG, JPG, WebP, GIF, or SVG/i);
    }
  });

  it('clones backup documents with embedded assets and remaps asset IDs safely', () => {
    const doc = createDefaultProject('With image');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');
    const img: BoardImageElement = {
      id: 'img-1',
      type: 'image',
      assetId: 'asset-old',
      x: 100,
      y: 120,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      width: 400,
      height: 300,
      alt: 'Sample',
    };
    slide.elements.push(img);
    doc.assets = [
      {
        id: 'asset-old',
        mimeType: 'image/png',
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      },
    ];

    const parsed = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const newAsset = parsed.data.assets?.[0];
    const newImg = parsed.data.slides[0]?.elements[0];
    expect(newAsset).toBeDefined();
    expect(newAsset?.id).not.toBe('asset-old');
    expect(newImg?.type).toBe('image');
    if (newImg?.type === 'image') {
      expect(newImg.assetId).toBe(newAsset?.id);
    }
  });
});
