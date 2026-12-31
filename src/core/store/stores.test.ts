import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultProject, type Stroke } from '../model';
import { useDocumentStore, useToolStore, useViewportStore } from './index';

function makeStroke(id: string): Stroke {
  return {
    id,
    type: 'stroke',
    tool: 'pen',
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    color: '#1B2028',
    width: 8,
    points: [
      { x: 10, y: 10, pressure: 0.5 },
      { x: 40, y: 30, pressure: 0.6 },
    ],
  };
}

describe('core stores', () => {
  beforeEach(() => {
    useDocumentStore.getState().loadDocument(createDefaultProject('Test lesson'));
    useToolStore.setState({
      activeTool: 'pen',
      color: '#1B2028',
      strokeWidth: 8,
      opacity: 1,
    });
    useViewportStore.getState().resetViewport();
  });

  it('adds, switches, deletes, and restores pages while protecting the last page', () => {
    const store = useDocumentStore.getState();
    const firstId = store.project.slideIds[0] ?? '';

    // Last page cannot be deleted
    expect(store.deleteSlide(firstId)).toBeNull();

    // Add second page and switch
    const second = store.addSlide();
    expect(useDocumentStore.getState().project.slideIds).toEqual([firstId, second.id]);
    expect(useDocumentStore.getState().activeSlideId).toBe(second.id);

    // Delete second page and restore via Undo info
    const deleted = useDocumentStore.getState().deleteSlide(second.id);
    expect(deleted).not.toBeNull();
    expect(useDocumentStore.getState().project.slideIds).toEqual([firstId]);
    expect(useDocumentStore.getState().activeSlideId).toBe(firstId);

    if (deleted) {
      useDocumentStore.getState().restoreDeletedSlide(deleted);
    }
    expect(useDocumentStore.getState().project.slideIds).toEqual([firstId, second.id]);
    expect(useDocumentStore.getState().activeSlideId).toBe(second.id);
  });

  it('adds, removes, and clears strokes on a page and tracks dirty state', () => {
    const slideId = useDocumentStore.getState().activeSlideId;
    useDocumentStore.getState().addElement(slideId, makeStroke('s1'));
    useDocumentStore.getState().addElement(slideId, makeStroke('s2'));

    let state = useDocumentStore.getState();
    expect(state.slidesById[slideId]?.elements).toHaveLength(2);
    expect(state.dirtySlideIds).toContain(slideId);
    expect(state.projectDirty).toBe(true);

    state.removeElement(slideId, 's1');
    expect(useDocumentStore.getState().slidesById[slideId]?.elements).toHaveLength(1);

    useDocumentStore.getState().clearSlide(slideId);
    expect(useDocumentStore.getState().slidesById[slideId]?.elements).toHaveLength(0);

    useDocumentStore.getState().markSaved([slideId], true);
    state = useDocumentStore.getState();
    expect(state.dirtySlideIds).toEqual([]);
    expect(state.projectDirty).toBe(false);
  });

  it('updates tool settings safely', () => {
    const tool = useToolStore.getState();
    tool.setActiveTool('eraser');
    tool.setColor('#1D5CD7');
    tool.setStrokeWidth(16);
    tool.setOpacity(2); // clamped to 1

    const next = useToolStore.getState();
    expect(next.activeTool).toBe('eraser');
    expect(next.color).toBe('#1D5CD7');
    expect(next.strokeWidth).toBe(16);
    expect(next.opacity).toBe(1);
  });

  it('zooms around an anchor point keeping the slide point stationary', () => {
    const anchor = { x: 400, y: 300 };
    useViewportStore.getState().setViewport({ scale: 1, offsetX: 50, offsetY: 20 });
    const beforeX = (anchor.x - 50) / 1;
    const beforeY = (anchor.y - 20) / 1;

    useViewportStore.getState().zoomAtPoint(2, anchor);
    const vp = useViewportStore.getState();
    expect(vp.scale).toBe(2);
    expect((anchor.x - vp.offsetX) / vp.scale).toBeCloseTo(beforeX, 6);
    expect((anchor.y - vp.offsetY) / vp.scale).toBeCloseTo(beforeY, 6);
  });
});
