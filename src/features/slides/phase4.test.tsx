import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createDefaultProject, parseProjectDocument } from '../../core/model';
import { useDocumentStore } from '../../core/store';
import { importPdfToSlides } from '../pdf/pdfImporter';
import { getGridColors } from './gridBackground';
import { SlideThumbnail } from './SlideThumbnail';

describe('Phase 4: page management, grids, and PDF import', () => {
  it('inserts page between, duplicates with fresh IDs & group remap, and reorders pages', () => {
    const doc = createDefaultProject('Phase 4');
    useDocumentStore.getState().loadDocument(doc);
    const firstId = doc.project.slideIds[0];
    if (!firstId) throw new Error('Expected first slide');

    useDocumentStore.getState().addElement(firstId, {
      id: 'el-a',
      type: 'shape',
      shape: 'rectangle',
      x: 10,
      y: 10,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      width: 100,
      height: 80,
      color: '#1B2028',
      strokeWidth: 8,
      groupId: 'grp-orig',
    });

    const dup = useDocumentStore.getState().duplicateSlide(firstId);
    expect(dup).not.toBeNull();
    if (!dup) return;
    expect(dup.id).not.toBe(firstId);
    expect(dup.elements[0]?.id).not.toBe('el-a');
    expect(dup.elements[0]?.groupId).toBeDefined();
    expect(dup.elements[0]?.groupId).not.toBe('grp-orig');

    const middle = useDocumentStore.getState().insertSlideAfter(firstId);
    expect(useDocumentStore.getState().project.slideIds).toEqual([
      firstId,
      middle.id,
      dup.id,
    ]);

    useDocumentStore.getState().moveSlide(dup.id, 0);
    expect(useDocumentStore.getState().project.slideIds).toEqual([
      dup.id,
      firstId,
      middle.id,
    ]);
  });

  it('validates and renders grid patterns cleanly on light and dark pages', () => {
    const doc = createDefaultProject('Grids');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');

    for (const pattern of ['none', 'square', 'dot', 'isometric', 'graph'] as const) {
      slide.background.pattern = pattern;
      expect(parseProjectDocument(doc).ok).toBe(true);
    }

    expect(getGridColors('#FFFFFF').minor).not.toBe(getGridColors('#17191C').minor);

    const { container } = render(
      <SlideThumbnail
        slide={{
          ...slide,
          background: { type: 'solid', color: '#FFFFFF', pattern: 'graph' },
        }}
      />,
    );
    expect(container.querySelector('pattern')).toBeInTheDocument();
  });

  it('rejects non-PDF files with a plain message', async () => {
    const bad = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    const res = await importPdfToSlides(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/PDF/i);
    }
  });
});
