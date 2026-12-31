import { describe, expect, it } from 'vitest';
import { createBlankSlide, createDefaultProject, parseProjectDocument, type Stroke } from '../model';
import { useDocumentStore } from '../store';
import { getStrokeOutline, simplifyForFreehand } from './strokeGeometry';

describe('Phase 7 performance checks', () => {
  it('handles 2,000+ strokes quickly in outline generation, simplification, and validation', () => {
    const start = performance.now();
    const strokes: Stroke[] = [];
    for (let i = 0; i < 2000; i += 1) {
      const y = (i % 40) * 25 + 20;
      const pts = [
        { x: 20, y, pressure: 0.4 },
        { x: 60, y: y + 4, pressure: 0.6 },
        { x: 100, y: y - 3, pressure: 0.5 },
        { x: 140, y, pressure: 0.7 },
      ];
      const simplified = simplifyForFreehand(pts);
      const outline = getStrokeOutline(simplified, 10, { last: true, tool: 'pen' });
      expect(outline.length).toBeGreaterThan(2);
      strokes.push({
        id: `s-${i}`,
        type: 'stroke',
        tool: 'pen',
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        color: '#1B2028',
        width: 10,
        points: simplified,
      });
    }

    const doc = createDefaultProject('Heavy board');
    if (doc.slides[0]) {
      doc.slides[0].elements = strokes;
    }
    expect(parseProjectDocument(doc).ok).toBe(true);
    const elapsedMs = performance.now() - start;
    // Generous ceiling to avoid CI flakiness while catching pathological regressions.
    expect(elapsedMs).toBeLessThan(10000);
  });

  it('loads and reorders a 100-page deck swiftly', () => {
    const start = performance.now();
    const slides = Array.from({ length: 100 }, () => createBlankSlide());
    const doc = {
      project: {
        id: 'perf-deck',
        schemaVersion: 2,
        name: '100-page deck',
        slideIds: slides.map((s) => s.id),
        updatedAt: Date.now(),
      },
      slides,
    };
    useDocumentStore.getState().loadDocument(doc);
    const lastId = slides[99]?.id;
    if (lastId) {
      useDocumentStore.getState().moveSlide(lastId, 0);
    }
    expect(useDocumentStore.getState().project.slideIds[0]).toBe(lastId);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
