import { useCallback, useRef } from 'react';
import { doesStrokeHitPoint } from '../core/canvas/strokeGeometry';
import { useLiveDrawing } from '../core/canvas/useLiveDrawing';
import {
  commitSlideElementsChange,
  recordElementsSnapshotEntry,
} from '../core/history/historyStore';
import type { BoardElement, Stroke } from '../core/model';
import { useDocumentStore, useToolStore, type DeletedSlideInfo } from '../core/store';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../shared/tokens/contrast';
import { DEFAULT_BACKGROUND_COLOR } from '../shared/tokens/palette';

export interface UseBoardActionsOptions {
  activeSlideId: string;
  backgroundColor: string | undefined;
  readOnly: boolean;
  onSlideDeleted: (removed: DeletedSlideInfo) => void;
}

export function useBoardActions({
  activeSlideId,
  backgroundColor,
  readOnly,
  onSlideDeleted,
}: UseBoardActionsOptions) {
  const slideIds = useDocumentStore((state) => state.project.slideIds);
  const slidesById = useDocumentStore((state) => state.slidesById);
  const setActiveSlide = useDocumentStore((state) => state.setActiveSlide);
  const deleteSlide = useDocumentStore((state) => state.deleteSlide);

  // Batch multiple erased strokes in a single drag into one undo step.
  const eraseSnapshotRef = useRef<{ slideId: string; before: BoardElement[] } | null>(
    null,
  );

  const currentIndex = Math.max(0, slideIds.indexOf(activeSlideId));

  const navigateByDelta = useCallback(
    (delta: number) => {
      const nextId = slideIds[currentIndex + delta];
      if (!nextId) return;
      const nextSlide = slidesById[nextId];
      if (!nextSlide) return;
      setActiveSlide(nextId);
      const toolState = useToolStore.getState();
      if (
        getContrastRatio(toolState.color, nextSlide.background.color) <
        MIN_VISIBLE_CONTRAST_RATIO
      ) {
        toolState.setColor(getReadableDefaultInk(nextSlide.background.color));
      }
    },
    [currentIndex, setActiveSlide, slideIds, slidesById],
  );

  const handleCommitStroke = useCallback(
    (stroke: Stroke) => {
      if (readOnly) return;
      commitSlideElementsChange(activeSlideId, (draft) => {
        draft.push(stroke);
      });
    },
    [activeSlideId, readOnly],
  );

  const handleEraseAtPoint = useCallback(
    (slidePoint: { x: number; y: number }) => {
      if (readOnly) return;
      const slide = useDocumentStore.getState().slidesById[activeSlideId];
      if (!slide) return;

      const hitIds = slide.elements
        .filter((el) => el.type === 'stroke' && doesStrokeHitPoint(el, slidePoint))
        .map((el) => el.id);
      if (hitIds.length === 0) return;

      if (
        !eraseSnapshotRef.current ||
        eraseSnapshotRef.current.slideId !== activeSlideId
      ) {
        eraseSnapshotRef.current = { slideId: activeSlideId, before: slide.elements };
      }
      const hitSet = new Set(hitIds);
      const nextElements = slide.elements.filter((el) => !hitSet.has(el.id));
      useDocumentStore.getState().replaceSlideElements(activeSlideId, nextElements);
    },
    [activeSlideId, readOnly],
  );

  const handleEraseEnd = useCallback(() => {
    const snap = eraseSnapshotRef.current;
    eraseSnapshotRef.current = null;
    if (!snap) return;
    const after = useDocumentStore.getState().slidesById[snap.slideId]?.elements;
    if (!after || after.length === snap.before.length) return;
    recordElementsSnapshotEntry(snap.slideId, snap.before, after);
  }, []);

  const handleDeleteSlide = useCallback(
    (slideId: string) => {
      if (readOnly) return;
      const removed = deleteSlide(slideId);
      if (removed) {
        onSlideDeleted(removed);
      }
    },
    [deleteSlide, onSlideDeleted, readOnly],
  );

  const drawing = useLiveDrawing({
    backgroundColor: backgroundColor ?? DEFAULT_BACKGROUND_COLOR,
    readOnly,
    onCommitStroke: handleCommitStroke,
    onEraseAtPoint: handleEraseAtPoint,
    onEraseEnd: handleEraseEnd,
  });

  return {
    currentIndex,
    totalPages: slideIds.length,
    navigateByDelta,
    handleDeleteSlide,
    drawing,
  };
}
