import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { doesStrokeHitPoint } from '../core/canvas/strokeGeometry';
import { useLiveDrawing } from '../core/canvas/useLiveDrawing';
import {
  commitSlideElementsChange,
  recordElementsSnapshotEntry,
} from '../core/history/historyStore';
import type { BoardElement, ImageCrop, ShapeKind, Stroke } from '../core/model';
import {
  useDocumentStore,
  useToolStore,
  useViewportStore,
  type DeletedSlideInfo,
} from '../core/store';
import { useSelectionController } from '../features/selection/useSelectionController';
import { applyCropToImageElement } from '../features/images/cropGeometry';
import {
  createCenteredImageElement,
  processImageFile,
} from '../features/images/imageProcessor';
import { createCenteredShape } from '../features/shapes/shapeDefaults';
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
  const activeTool = useToolStore((state) => state.activeTool);

  const selection = useSelectionController({ slideId: activeSlideId, readOnly });
  const { clearSelection } = selection;

  // Clear selection when switching pages or switching away from Select tool.
  useEffect(() => {
    clearSelection();
  }, [activeSlideId, clearSelection]);

  useEffect(() => {
    if (activeTool !== 'select') {
      clearSelection();
    }
  }, [activeTool, clearSelection]);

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

  const onStagePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (useToolStore.getState().activeTool === 'select') {
        selection.handlePointerDown(e, rect);
      } else {
        drawing.handlePointerDown(e, rect);
      }
    },
    [drawing, selection],
  );

  const onStagePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (useToolStore.getState().activeTool === 'select') {
        selection.handlePointerMove(e, rect);
      } else {
        drawing.handlePointerMove(e, rect);
      }
    },
    [drawing, selection],
  );

  const onStagePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (useToolStore.getState().activeTool === 'select') {
        selection.handlePointerUp(e, rect);
      } else {
        drawing.handlePointerUp(e, rect);
      }
    },
    [drawing, selection],
  );

  const onStagePointerCancel = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect?: DOMRect) => {
      if (useToolStore.getState().activeTool === 'select' && rect) {
        selection.handlePointerCancel(e, rect);
      } else {
        drawing.handlePointerCancel();
      }
    },
    [drawing, selection],
  );

  const handleAddShape = useCallback(
    (kind: ShapeKind) => {
      if (readOnly) return;
      const slide = useDocumentStore.getState().slidesById[activeSlideId];
      if (!slide) return;
      const vp = useViewportStore.getState();
      const toolState = useToolStore.getState();
      const shape = createCenteredShape(
        kind,
        slide,
        vp,
        toolState.color,
        toolState.strokeWidth,
        { color: toolState.shapeFillColor, opacity: toolState.shapeFillOpacity },
      );
      commitSlideElementsChange(activeSlideId, (draft) => {
        draft.push(shape);
      });
      toolState.setActiveTool('select');
      selection.selectOnly(shape.id);
    },
    [activeSlideId, readOnly, selection],
  );

  const handleAddImageFile = useCallback(
    async (file: File): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (readOnly) {
        return { ok: false, error: 'This board is view only right now.' };
      }
      const processed = await processImageFile(file);
      if (!processed.ok) return processed;

      const slide = useDocumentStore.getState().slidesById[activeSlideId];
      if (!slide) return { ok: false, error: 'No page is open.' };

      try {
        const vp = useViewportStore.getState();
        const imageEl = await createCenteredImageElement(processed.data, slide, vp);
        commitSlideElementsChange(activeSlideId, (draft) => {
          draft.unshift(imageEl);
        });
        useToolStore.getState().setActiveTool('select');
        selection.selectOnly(imageEl.id);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Could not save that image on this device. Please try a smaller image.',
        };
      }
    },
    [activeSlideId, readOnly, selection],
  );

  const handleApplyImageCrop = useCallback(
    (elementId: string, crop: ImageCrop) => {
      if (readOnly) return;
      commitSlideElementsChange(activeSlideId, (draft) => {
        const target = draft.find((el) => el.id === elementId);
        if (!target || target.type !== 'image') return;
        const updated = applyCropToImageElement(target, crop);
        target.x = updated.x;
        target.y = updated.y;
        target.width = updated.width;
        target.height = updated.height;
        if (updated.crop) {
          target.crop = updated.crop;
        } else {
          delete target.crop;
        }
      });
    },
    [activeSlideId, readOnly],
  );

  const handleUpdateShapesFill = useCallback(
    (
      elementIds: readonly string[],
      fillColor: string | null,
      fillOpacity: number,
    ) => {
      if (readOnly || elementIds.length === 0) return;
      const idSet = new Set(elementIds);
      const clampedOpacity = Math.min(1, Math.max(0.05, fillOpacity));
      commitSlideElementsChange(activeSlideId, (draft) => {
        for (const el of draft) {
          if (el.type === 'shape' && idSet.has(el.id)) {
            if (fillColor) {
              el.fillColor = fillColor;
              el.fillOpacity = clampedOpacity;
            } else {
              delete el.fillColor;
              delete el.fillOpacity;
            }
          }
        }
      });
    },
    [activeSlideId, readOnly],
  );

  return {
    currentIndex,
    totalPages: slideIds.length,
    navigateByDelta,
    handleAddShape,
    handleUpdateShapesFill,
    handleAddImageFile,
    handleApplyImageCrop,
    handleDeleteSlide,
    liveLayerRef: drawing.liveLayerRef,
    onStagePointerDown,
    onStagePointerMove,
    onStagePointerUp,
    onStagePointerCancel,
    selection,
  };
}
