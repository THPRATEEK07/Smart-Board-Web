import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultProject, type Stroke } from '../model';
import { useDocumentStore } from '../store';
import {
  MAX_HISTORY_STEPS,
  commitSlideElementsChange,
  recordElementsSnapshotEntry,
  redoCurrentSlide,
  undoCurrentSlide,
  useHistoryStore,
} from './historyStore';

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
    width: 12,
    points: [
      { x: 0, y: 0, pressure: 0.5 },
      { x: 100, y: 100, pressure: 0.5 },
    ],
  };
}

describe('historyStore', () => {
  beforeEach(() => {
    useDocumentStore.getState().loadDocument(createDefaultProject('History test'));
    useHistoryStore.getState().resetAllHistory();
  });

  it('undoes and redoes drawing on the current page only', () => {
    const doc = useDocumentStore.getState();
    const page1 = doc.activeSlideId;
    const page2 = doc.addSlide().id;

    commitSlideElementsChange(page1, (draft) => {
      draft.push(makeStroke('p1-a'));
    });
    commitSlideElementsChange(page2, (draft) => {
      draft.push(makeStroke('p2-a'));
    });

    expect(undoCurrentSlide(page2)).toBe(true);
    expect(useDocumentStore.getState().slidesById[page2]?.elements).toHaveLength(0);
    // Page 1 is untouched
    expect(useDocumentStore.getState().slidesById[page1]?.elements).toHaveLength(1);

    expect(redoCurrentSlide(page2)).toBe(true);
    expect(useDocumentStore.getState().slidesById[page2]?.elements).toHaveLength(1);
  });

  it('caps per-slide undo history at 100 steps', () => {
    const slideId = useDocumentStore.getState().activeSlideId;
    for (let i = 0; i < MAX_HISTORY_STEPS + 15; i += 1) {
      commitSlideElementsChange(slideId, (draft) => {
        draft.push(makeStroke(`s-${i}`));
      });
    }
    expect(useHistoryStore.getState().bySlideId[slideId]?.undo).toHaveLength(
      MAX_HISTORY_STEPS,
    );
  });

  it('clears redo stack when a new edit happens and supports batch erase snapshot', () => {
    const slideId = useDocumentStore.getState().activeSlideId;
    commitSlideElementsChange(slideId, (draft) => {
      draft.push(makeStroke('a'), makeStroke('b'));
    });

    const beforeErase = useDocumentStore.getState().slidesById[slideId]?.elements ?? [];
    useDocumentStore.getState().replaceSlideElements(slideId, []);
    recordElementsSnapshotEntry(slideId, beforeErase, []);

    expect(undoCurrentSlide(slideId)).toBe(true);
    expect(useDocumentStore.getState().slidesById[slideId]?.elements).toHaveLength(2);

    // New edit clears redo
    commitSlideElementsChange(slideId, (draft) => {
      draft.push(makeStroke('c'));
    });
    expect(redoCurrentSlide(slideId)).toBe(false);
  });
});
