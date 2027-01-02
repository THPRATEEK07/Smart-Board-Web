import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  doesStrokeHitPoint,
  splitStrokeByEraser,
} from '../core/canvas/strokeGeometry';
import { screenToSlide, type Point2D } from '../core/canvas/coordinates';
import { useLaserPointer } from '../core/canvas/useLaserPointer';
import { useLiveDrawing } from '../core/canvas/useLiveDrawing';
import {
  getEffectiveStrokeWidth,
  getEffectiveTextSize,
  getZoomCompensatedSize,
} from '../core/canvas/zoomSizing';
import {
  commitSlideElementsChange,
  recordElementsSnapshotEntry,
} from '../core/history/historyStore';
import type {
  BoardElement,
  ImageCrop,
  ShapeKind,
  Stroke,
  TextElement,
} from '../core/model';
import { createId } from '../shared/utils/id';
import {
  useDocumentStore,
  useToolStore,
  useViewportStore,
  type DeletedSlideInfo,
} from '../core/store';
import { insertShapeRespectingInk } from '../features/selection/groupAndLayer';
import type { TextStylePatch } from '../features/text/TextFormatToolbar';
import { useSelectionController } from '../features/selection/useSelectionController';
import { applyCropToImageElement } from '../features/images/cropGeometry';
import {
  createCenteredImageElement,
  processImageFile,
} from '../features/images/imageProcessor';
import {
  createCenteredShape,
  createCustomPolygonShape,
} from '../features/shapes/shapeDefaults';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../shared/tokens/contrast';
import { DEFAULT_BACKGROUND_COLOR } from '../shared/tokens/palette';

export interface UseBoardActionsOptions {
  activeSlideId: string;
  backgroundColor: string | undefined;
  isCanvas?: boolean;
  readOnly: boolean;
  onSlideDeleted: (removed: DeletedSlideInfo) => void;
  onStylusAutoEnabled?: () => void;
}

export function useBoardActions({
  activeSlideId,
  backgroundColor,
  isCanvas = false,
  readOnly,
  onSlideDeleted,
  onStylusAutoEnabled,
}: UseBoardActionsOptions) {
  const slideIds = useDocumentStore((state) => state.project.slideIds);
  const slidesById = useDocumentStore((state) => state.slidesById);
  const setActiveSlide = useDocumentStore((state) => state.setActiveSlide);
  const deleteSlide = useDocumentStore((state) => state.deleteSlide);
  const activeTool = useToolStore((state) => state.activeTool);

  const selection = useSelectionController({ slideId: activeSlideId, readOnly });
  const { clearSelection } = selection;

  const [editingTextTarget, setEditingTextTarget] = useState<{
    slideId: string;
    elementId: string;
  } | null>(null);
  const [polygonDraftPoints, setPolygonDraftPoints] = useState<Point2D[]>([]);

  const editingTextId =
    editingTextTarget &&
    editingTextTarget.slideId === activeSlideId &&
    (activeTool === 'select' || activeTool === 'text')
      ? editingTextTarget.elementId
      : null;

  const setEditingTextId = useCallback(
    (elementId: string | null) => {
      setEditingTextTarget(elementId ? { slideId: activeSlideId, elementId } : null);
    },
    [activeSlideId],
  );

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

      const { eraserMode, eraserSize } = useToolStore.getState();

      if (eraserMode === 'partial') {
        let changed = false;
        const nextElements: BoardElement[] = [];
        for (const el of slide.elements) {
          if (el.type !== 'stroke' || el.locked) {
            nextElements.push(el);
            continue;
          }
          const pieces = splitStrokeByEraser(el, slidePoint, eraserSize);
          if (pieces === null) {
            nextElements.push(el);
          } else {
            changed = true;
            nextElements.push(...pieces);
          }
        }
        if (!changed) return;
        if (
          !eraseSnapshotRef.current ||
          eraseSnapshotRef.current.slideId !== activeSlideId
        ) {
          eraseSnapshotRef.current = { slideId: activeSlideId, before: slide.elements };
        }
        useDocumentStore.getState().replaceSlideElements(activeSlideId, nextElements);
        return;
      }

      const hitIds = slide.elements
        .filter((el) => el.type === 'stroke' && !el.locked && doesStrokeHitPoint(el, slidePoint))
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
    if (!after || after === snap.before) return;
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
    isCanvas,
    readOnly,
    onCommitStroke: handleCommitStroke,
    onEraseAtPoint: handleEraseAtPoint,
    onEraseEnd: handleEraseEnd,
  });

  const laser = useLaserPointer(drawing.liveLayerRef);

  const handleCreateTextAt = useCallback(
    (slidePoint: { x: number; y: number }) => {
      if (readOnly) return;
      const toolState = useToolStore.getState();
      const vpScale = useViewportStore.getState().scale;
      const saved = toolState.textStyle;
      const bg = backgroundColor ?? DEFAULT_BACKGROUND_COLOR;
      const safeColor =
        getContrastRatio(saved.color, bg) < MIN_VISIBLE_CONTRAST_RATIO
          ? toolState.color
          : saved.color;
      const effectiveFontSize = getEffectiveTextSize(saved.fontSize, vpScale, isCanvas);
      const effectiveWidth = getZoomCompensatedSize(420, vpScale, isCanvas);
      const effectiveHeight = Math.max(
        getZoomCompensatedSize(96, vpScale, isCanvas),
        Math.round(effectiveFontSize * 1.8),
      );
      const textEl: TextElement = {
        id: createId(),
        type: 'text',
        text: '',
        x: isCanvas ? slidePoint.x : Math.max(24, slidePoint.x),
        y: isCanvas ? slidePoint.y : Math.max(24, slidePoint.y),
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        width: effectiveWidth,
        height: effectiveHeight,
        fontSize: effectiveFontSize,
        color: safeColor,
        align: saved.align,
        fontFamily: saved.fontFamily,
        bold: saved.bold,
        italic: saved.italic,
        underline: saved.underline,
      };
      commitSlideElementsChange(activeSlideId, (draft) => {
        draft.push(textEl);
      });
      toolState.setActiveTool('select');
      selection.selectOnly(textEl.id);
      setEditingTextId(textEl.id);
    },
    [activeSlideId, backgroundColor, isCanvas, readOnly, selection, setEditingTextId],
  );

  const handleUpdateTextStyle = useCallback(
    (elementIds: readonly string[], patch: TextStylePatch) => {
      useToolStore.getState().updateTextStyle(patch);
      if (readOnly || elementIds.length === 0) return;
      const idSet = new Set(elementIds);
      commitSlideElementsChange(activeSlideId, (draft) => {
        for (const el of draft) {
          if (el.type !== 'text' || !idSet.has(el.id)) continue;
          if (patch.fontSize !== undefined) {
            el.fontSize = Math.min(400, Math.max(8, Math.round(patch.fontSize)));
          }
          if (patch.fontFamily !== undefined) el.fontFamily = patch.fontFamily;
          if (patch.color !== undefined) el.color = patch.color;
          if (patch.bold !== undefined) el.bold = patch.bold;
          if (patch.italic !== undefined) el.italic = patch.italic;
          if (patch.underline !== undefined) el.underline = patch.underline;
          if (patch.align !== undefined) el.align = patch.align;
        }
      });
    },
    [activeSlideId, readOnly],
  );

  const handleCommitTextEdit = useCallback(
    (elementId: string, nextText: string, width: number, height: number) => {
      setEditingTextId(null);
      if (readOnly) return;
      const trimmed = nextText.trim();
      commitSlideElementsChange(activeSlideId, (draft) => {
        const idx = draft.findIndex((el) => el.id === elementId && el.type === 'text');
        if (idx === -1) return;
        if (!trimmed) {
          draft.splice(idx, 1);
          return;
        }
        const target = draft[idx];
        if (target && target.type === 'text') {
          target.text = nextText;
          target.width = width;
          target.height = height;
        }
      });
      if (!trimmed) {
        selection.clearSelection();
      }
    },
    [activeSlideId, readOnly, selection, setEditingTextId],
  );

  const handleCancelTextEdit = useCallback(
    (elementId: string) => {
      setEditingTextId(null);
      const slide = useDocumentStore.getState().slidesById[activeSlideId];
      const target = slide?.elements.find(
        (el) => el.id === elementId && el.type === 'text',
      );
      if (target && target.type === 'text' && !target.text.trim()) {
        commitSlideElementsChange(activeSlideId, (draft) => {
          const idx = draft.findIndex((el) => el.id === elementId);
          if (idx !== -1) draft.splice(idx, 1);
        });
        selection.clearSelection();
      }
    },
    [activeSlideId, selection, setEditingTextId],
  );

  const handleFinishPolygon = useCallback(() => {
    setPolygonDraftPoints((prev) => {
      if (prev.length < 3 || readOnly) return [];
      const toolState = useToolStore.getState();
      const vpScale = useViewportStore.getState().scale;
      const shape = createCustomPolygonShape(
        prev,
        toolState.color,
        getEffectiveStrokeWidth(Math.max(4, toolState.strokeWidth), vpScale, isCanvas),
        {
          color: toolState.shapeFillColor,
          opacity: toolState.shapeFillOpacity,
        },
      );
      if (shape) {
        commitSlideElementsChange(activeSlideId, (draft) => {
          insertShapeRespectingInk(draft, shape);
        });
        toolState.setActiveTool('select');
        selection.selectOnly(shape.id);
      }
      return [];
    });
  }, [activeSlideId, isCanvas, readOnly, selection]);

  const handleStartPolygon = useCallback(() => {
    if (readOnly) return;
    setPolygonDraftPoints([]);
    useToolStore.getState().setActiveTool('polygon');
  }, [readOnly]);

  const handleUndoPolygonPoint = useCallback(() => {
    setPolygonDraftPoints((prev) => prev.slice(0, -1));
  }, []);

  const handleCancelPolygon = useCallback(() => {
    setPolygonDraftPoints([]);
    useToolStore.getState().setActiveTool('select');
  }, []);

  const onStagePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      const tool = useToolStore.getState().activeTool;
      if (tool === 'polygon') {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const vp = useViewportStore.getState();
        const pt = screenToSlide({ x: e.clientX - rect.left, y: e.clientY - rect.top }, vp);
        const first = polygonDraftPoints[0];
        if (
          polygonDraftPoints.length >= 3 &&
          first &&
          Math.hypot(pt.x - first.x, pt.y - first.y) <= 24 / Math.max(0.1, vp.scale)
        ) {
          handleFinishPolygon();
        } else {
          setPolygonDraftPoints((prev) => [...prev, pt]);
        }
      } else if (tool === 'laser') {
        laser.handlePointerDown(e, rect);
      } else if (tool === 'text') {
        e.preventDefault();
        const vp = useViewportStore.getState();
        const pt = screenToSlide({ x: e.clientX - rect.left, y: e.clientY - rect.top }, vp);
        handleCreateTextAt(pt);
      } else if (tool === 'select') {
        selection.handlePointerDown(e, rect);
      } else {
        drawing.handlePointerDown(e, rect);
      }
    },
    [drawing, handleCreateTextAt, handleFinishPolygon, laser, polygonDraftPoints, selection],
  );

  const onStagePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      const tool = useToolStore.getState().activeTool;
      if (tool === 'polygon') return;
      if (tool === 'laser') {
        laser.handlePointerMove(e, rect);
      } else if (tool === 'select') {
        selection.handlePointerMove(e, rect);
      } else {
        drawing.handlePointerMove(e, rect);
      }
    },
    [drawing, laser, selection],
  );

  const onStagePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      const tool = useToolStore.getState().activeTool;
      if (tool === 'polygon') return;
      if (tool === 'laser') {
        laser.handlePointerUp(e);
      } else if (tool === 'select') {
        selection.handlePointerUp(e, rect);
      } else {
        drawing.handlePointerUp(e, rect);
      }
    },
    [drawing, laser, selection],
  );

  const onStagePointerCancel = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, rect?: DOMRect) => {
      const tool = useToolStore.getState().activeTool;
      if (tool === 'polygon') return;
      if (tool === 'laser') {
        laser.handlePointerCancel(e);
      } else if (tool === 'select' && rect) {
        selection.handlePointerCancel(e, rect);
      } else {
        drawing.handlePointerCancel();
      }
    },
    [drawing, laser, selection],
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
        isCanvas,
      );
      commitSlideElementsChange(activeSlideId, (draft) => {
        insertShapeRespectingInk(draft, shape);
      });
      toolState.setActiveTool('select');
      selection.selectOnly(shape.id);
    },
    [activeSlideId, isCanvas, readOnly, selection],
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
        const imageEl = await createCenteredImageElement(processed.data, slide, vp, isCanvas);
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
    [activeSlideId, isCanvas, readOnly, selection],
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
    handleStartPolygon,
    handleFinishPolygon,
    handleUndoPolygonPoint,
    handleCancelPolygon,
    polygonDraftPoints,
    handleUpdateShapesFill,
    handleAddImageFile,
    handleApplyImageCrop,
    handleDeleteSlide,
    editingTextId,
    setEditingTextId,
    handleCommitTextEdit,
    handleCancelTextEdit,
    handleUpdateTextStyle,
    onStylusAutoEnabled,
    liveLayerRef: drawing.liveLayerRef,
    onStagePointerDown,
    onStagePointerMove,
    onStagePointerUp,
    onStagePointerCancel,
    selection,
  };
}
