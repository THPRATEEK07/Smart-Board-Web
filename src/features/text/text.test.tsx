import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  createDefaultProject,
  parseProjectDocument,
  type TextElement,
} from '../../core/model';
import { parseBackupAsNewCopy } from '../../core/persistence/backup';
import { DARK_FALLBACK_INK, LIGHT_FALLBACK_INK } from '../../shared/tokens/contrast';
import { SlideThumbnail } from '../slides/SlideThumbnail';
import {
  hasDevanagari,
  resolveCanvasFontString,
  TEXT_FONTS,
  TEXT_SIZE_PRESETS,
} from './fontCatalog';

describe('text tool elements', () => {
  it('validates Hindi/Devanagari text, keeps contrast safe in thumbnails, and survives backups', () => {
    const doc = createDefaultProject('Hindi lesson');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');

    const hindi: TextElement = {
      id: 'txt-1',
      type: 'text',
      text: 'नमस्ते भारत\nगणित कक्षा',
      x: 100,
      y: 120,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      width: 480,
      height: 140,
      fontSize: 48,
      color: DARK_FALLBACK_INK,
      align: 'left',
    };
    slide.elements.push(hindi);

    expect(parseProjectDocument(doc).ok).toBe(true);

    const { container } = render(
      <SlideThumbnail
        slide={{
          ...slide,
          background: { type: 'solid', color: '#17191C' },
        }}
      />,
    );
    const svgText = container.querySelector('text');
    expect(svgText).toBeInTheDocument();
    expect(svgText?.getAttribute('fill')).toBe(LIGHT_FALLBACK_INK);
    expect(svgText?.textContent).toContain('नमस्ते भारत');

    const backup = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(backup.ok).toBe(true);
    if (backup.ok) {
      const cloned = backup.data.slides[0]?.elements[0];
      expect(cloned?.type).toBe('text');
      if (cloned?.type === 'text') {
        expect(cloned.text).toBe('नमस्ते भारत\nगणित कक्षा');
      }
    }
  });

  it('keeps legacy text unchanged and validates styled fonts, bold, italic, underline, and presets', () => {
    expect(TEXT_FONTS.length).toBeGreaterThanOrEqual(6);
    expect(TEXT_FONTS.length).toBeLessThanOrEqual(8);
    expect(TEXT_SIZE_PRESETS).toEqual([12, 16, 20, 24, 28, 32, 40, 48, 64, 72, 96]);
    expect(hasDevanagari('गणित')).toBe(true);
    expect(hasDevanagari('Algebra')).toBe(false);

    const legacyFontStr = resolveCanvasFontString({ fontSize: 32 });
    expect(legacyFontStr).toContain('Atkinson Hyperlegible');
    expect(legacyFontStr).not.toContain('bold');
    expect(legacyFontStr).not.toContain('italic');

    const doc = createDefaultProject('Styled text');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');
    const styled: TextElement = {
      id: 'txt-styled',
      type: 'text',
      text: 'Styled नमस्ते',
      x: 50,
      y: 60,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      width: 400,
      height: 120,
      fontSize: 48,
      color: '#1D5CD7',
      align: 'center',
      fontFamily: 'lora',
      bold: true,
      italic: true,
      underline: true,
    };
    slide.elements.push(styled);

    expect(parseProjectDocument(doc).ok).toBe(true);
    expect(resolveCanvasFontString(styled)).toContain('italic bold 48px');
    expect(resolveCanvasFontString(styled)).toContain('Lora');

    const { container } = render(<SlideThumbnail slide={slide} />);
    const svgText = container.querySelector('text');
    expect(svgText?.getAttribute('font-weight')).toBe('bold');
    expect(svgText?.getAttribute('font-style')).toBe('italic');
    expect(svgText?.getAttribute('text-decoration')).toBe('underline');
    expect(svgText?.getAttribute('text-anchor')).toBe('middle');
    expect(svgText?.getAttribute('font-family')).toContain('Lora');

    const backup = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(backup.ok).toBe(true);
    if (backup.ok) {
      const cloned = backup.data.slides[0]?.elements[0];
      expect(cloned?.type === 'text' && cloned.fontFamily).toBe('lora');
      expect(cloned?.type === 'text' && cloned.bold).toBe(true);
      expect(cloned?.type === 'text' && cloned.italic).toBe(true);
      expect(cloned?.type === 'text' && cloned.underline).toBe(true);
    }
  });
});
