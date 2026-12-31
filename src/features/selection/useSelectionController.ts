import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { screenToSlide, type Point2D } from '../../core/canvas/coordinates';
import {
  commitSlideElementsChange,
  recordElementsSnapshotEntry,
} from '../../core/history/historyStore';
import type { BoardElement, ShapeElement } from '../../core/model';
import { useDocumentStore, useToolStore, useViewportStore } from '../../core/store';
import {
  computeAngleGeometry,
  getAngleArms,
  localPointToAngleDeg,
  normalizeDeg,
} from '../shapes/angleGeometry';
import { cloneElementsWithOffset, useClipboardStore } from './clipboardStore';
import {
  expandSelectionToGroups,
  groupElements,
  reorderElementsLayer,
  setElementsLocked,
  ungroupElements,
  type LayerAction,
} from './groupAndLayer';
import {
  angleBetweenDeg,
  boxesIntersect,
  doesElementIntersectLasso,
  getCornerPositions,
  getOppositeCorner,
  getRotateHandlePosition,
  getSelectionBounds,
  hitTestElement,
  moveElement,
  normalizeRect,
  rotateElementAroundCenter,
  scaleElementAroundAnchor,
  transformLocalToWorld,
  transformWorldToLocal,
  type CornerHandle,
  type RectBox,
} from './selectionGeometry';
import { useSelectionStore } from './selectionStore';

type DragMode =
  | { kind: 'marquee'; start: Point2D; mode: 'box' | 'lasso' }
  | { kind: 'move'; start: Point2D; before: BoardElement[] }
  | {
      kind: 'resize';
      handle: CornerHandle;
      anchor: Point2D;
      startDist: number;
      before: BoardElement[];
    }
  | {
      kind: 'rotate';
      center: Point2D;
      startAngle: number;
      before: BoardElement[];
    }
  | {
      kind: 'angle-arm';
      elementId: string;
      arm: 1 | 2;
      before: BoardElement[];
    };

export interface UseSelectionControllerOptions {
  slideId: string;
  readOnly: boolean;
}

export function useSelectionController({
  slideId,
  readOnly,
}: UseSelectionControllerOptions) {
  const selectedIds = useSelectionStore((state) => state.selectedIds);
  const setSelection = useSelectionStore((state) => state.setSelection);
  const selectOnly = useSelectionStore((state) => state.selectOnly);
  const clearSelection = useSelectionStore((state) => state.clearSelection);
  const clipboardCount = useClipboardStore((state) => state.elements.length);

  const [marqueeRect, setMarqueeRect] = useState<RectBox | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Point2D[]>([]);

  const dragRef = useRef<DragMode | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const lassoRef = useRef<Point2D[]>([]);

  const getSlidePoint = (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
    const vp = useViewportStore.getState();
    return screenToSlide(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      vp,
    );
  };

  const getCurrentSelected = useCallback((): BoardElement[] => {
    const slide = useDocumentStore.getState().slidesById[slideId];
    if (!slide) return [];
    const idSet = new Set(useSelectionStore.getState().selectedIds);
    return slide.elements.filter((el) => idSet.has(el.id));
  }, [slideId]);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const slide = useDocumentStore.getState().slidesById[slideId];
      if (!slide) return;

      const vp = useViewportStore.getState();
      const point = getSlidePoint(event, rect);
      const safeScale = Math.max(0.1, vp.scale);
      const handleHitRadius = 15 / safeScale;
      const rotateOffset = 42 / safeScale;

      const selectedElements = getCurrentSelected();
      const hasLocked = selectedElements.some((el) => Boolean(el.locked));
      const bounds = getSelectionBounds(selectedElements);

      event.currentTarget.setPointerCapture?.(event.pointerId);
      pointerIdRef.current = event.pointerId;

      if (!readOnly && bounds && !hasLocked) {
        // 0. Draggable angle arms when a single angle shape is selected
        if (selectedElements.length === 1) {
          const single = selectedElements[0];
          if (single && single.type === 'shape' && single.shape === 'angle') {
            const g = computeAngleGeometry(single);
            const h1 = transformLocalToWorld(g.arm1End, single);
            const h2 = transformLocalToWorld(g.arm2End, single);
            const armHit = 20 / safeScale;
            if (Math.hypot(point.x - h2.x, point.y - h2.y) <= armHit) {
              dragRef.current = {
                kind: 'angle-arm',
                elementId: single.id,
                arm: 2,
                before: slide.elements,
              };
              return;
            }
            if (Math.hypot(point.x - h1.x, point.y - h1.y) <= armHit) {
              dragRef.current = {
                kind: 'angle-arm',
                elementId: single.id,
                arm: 1,
                before: slide.elements,
              };
              return;
            }
          }
        }

        // 1. Rotate handle (checked first, well above top edge)
        const rotPos = getRotateHandlePosition(bounds, rotateOffset);
        if (Math.hypot(point.x - rotPos.x, point.y - rotPos.y) <= handleHitRadius) {
          const center = {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          };
          dragRef.current = {
            kind: 'rotate',
            center,
            startAngle: angleBetweenDeg(center, point),
            before: slide.elements,
          };
          return;
        }

        // 2. Corner resize handles (skip centre if user drags directly on the stroke)
        const distToCenter = Math.hypot(
          point.x - (bounds.x + bounds.width / 2),
          point.y - (bounds.y + bounds.height / 2),
        );
        const corners = getCornerPositions(bounds);
        if (distToCenter > handleHitRadius * 1.1) {
          for (const key of ['nw', 'ne', 'se', 'sw'] as const) {
            const corner = corners[key];
            if (Math.hypot(point.x - corner.x, point.y - corner.y) <= handleHitRadius) {
              const anchor = corners[getOppositeCorner(key)];
              const startDist = Math.max(
                10,
                Math.hypot(corner.x - anchor.x, corner.y - anchor.y),
              );
              dragRef.current = {
                kind: 'resize',
                handle: key,
                anchor,
                startDist,
                before: slide.elements,
              };
              return;
            }
          }
        }

        // 3. Inside selection box (plus small screen-space padding) -> drag to move
        const movePad = 12 / safeScale;
        if (
          point.x >= bounds.x - movePad &&
          point.x <= bounds.x + bounds.width + movePad &&
          point.y >= bounds.y - movePad &&
          point.y <= bounds.y + bounds.height + movePad
        ) {
          dragRef.current = {
            kind: 'move',
            start: point,
            before: slide.elements,
          };
          return;
        }
      }

      // 4. Tap directly on an element (respects actual slide.elements layer order)
      for (let i = slide.elements.length - 1; i >= 0; i -= 1) {
        const el = slide.elements[i];
        if (!el) continue;
        if (hitTestElement(el, point, 16 / safeScale)) {
          const expanded = expandSelectionToGroups(slide.elements, [el.id]);
          setSelection(expanded);
          if (!readOnly && !expanded.some((id) => slide.elements.find((x) => x.id === id)?.locked)) {
            dragRef.current = {
              kind: 'move',
              start: point,
              before: slide.elements,
            };
          }
          return;
        }
      }

      // 5. Empty space -> box or lasso marquee
      clearSelection();
      const mode = useToolStore.getState().selectionMode;
      dragRef.current = { kind: 'marquee', start: point, mode };
      if (mode === 'lasso') {
        lassoRef.current = [point];
        setLassoPoints([point]);
      } else {
        setMarqueeRect({ x: point.x, y: point.y, width: 0, height: 0 });
      }
    },
    [clearSelection, getCurrentSelected, readOnly, setSelection, slideId],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (pointerIdRef.current !== event.pointerId || !dragRef.current) return;
      const point = getSlidePoint(event, rect);
      const drag = dragRef.current;

      if (drag.kind === 'marquee') {
        if (drag.mode === 'lasso') {
          lassoRef.current.push(point);
          setLassoPoints([...lassoRef.current]);
        } else {
          setMarqueeRect(normalizeRect(drag.start, point));
        }
        return;
      }

      const idSet = new Set(useSelectionStore.getState().selectedIds);
      if (idSet.size === 0) return;

      if (drag.kind === 'move') {
        const dx = point.x - drag.start.x;
        const dy = point.y - drag.start.y;
        const next = drag.before.map((el) => (idSet.has(el.id) ? moveElement(el, dx, dy) : el));
        useDocumentStore.getState().replaceSlideElements(slideId, next);
      } else if (drag.kind === 'resize') {
        const dist = Math.hypot(point.x - drag.anchor.x, point.y - drag.anchor.y);
        const factor = dist / drag.startDist;
        const next = drag.before.map((el) =>
          idSet.has(el.id) ? scaleElementAroundAnchor(el, drag.anchor, factor) : el,
        );
        useDocumentStore.getState().replaceSlideElements(slideId, next);
      } else if (drag.kind === 'rotate') {
        const deltaDeg = angleBetweenDeg(drag.center, point) - drag.startAngle;
        const next = drag.before.map((el) =>
          idSet.has(el.id)
            ? rotateElementAroundCenter(el, drag.center, deltaDeg)
            : el,
        );
        useDocumentStore.getState().replaceSlideElements(slideId, next);
      } else if (drag.kind === 'angle-arm') {
        const next = drag.before.map((el) => {
          if (
            el.id !== drag.elementId ||
            el.type !== 'shape' ||
            el.shape !== 'angle'
          ) {
            return el;
          }
          const shapeEl: ShapeElement = el;
          const local = transformWorldToLocal(point, shapeEl);
          const g = computeAngleGeometry(shapeEl);
          const deg = Math.round(localPointToAngleDeg(g.vertex, local));
          const arms = getAngleArms(shapeEl);
          const arm1AngleDeg = drag.arm === 1 ? deg : arms.arm1Deg;
          const arm2AngleDeg = drag.arm === 2 ? deg : arms.arm2Deg;
          return {
            ...shapeEl,
            arm1AngleDeg,
            arm2AngleDeg,
            angleDeg: normalizeDeg(arm2AngleDeg - arm1AngleDeg),
          };
        });
        useDocumentStore.getState().replaceSlideElements(slideId, next);
      }
    },
    [slideId],
  );

  const finishDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect, cancelled: boolean) => {
      if (pointerIdRef.current !== event.pointerId) return;
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      const drag = dragRef.current;
      dragRef.current = null;
      pointerIdRef.current = null;
      if (!drag) return;

      if (drag.kind === 'marquee') {
        const slide = useDocumentStore.getState().slidesById[slideId];
        if (!cancelled && slide) {
          if (drag.mode === 'lasso' && lassoRef.current.length >= 3) {
            const ids = slide.elements
              .filter((el) => doesElementIntersectLasso(el, lassoRef.current))
              .map((el) => el.id);
            setSelection(expandSelectionToGroups(slide.elements, ids));
          } else {
            const box = normalizeRect(drag.start, getSlidePoint(event, rect));
            if (box.width > 4 || box.height > 4) {
              const ids = slide.elements
                .filter((el) => {
                  const bounds = getSelectionBounds([el]);
                  return bounds ? boxesIntersect(bounds, box) : false;
                })
                .map((el) => el.id);
              setSelection(expandSelectionToGroups(slide.elements, ids));
            }
          }
        }
        lassoRef.current = [];
        setLassoPoints([]);
        setMarqueeRect(null);
        return;
      }

      if (cancelled) {
        useDocumentStore.getState().replaceSlideElements(slideId, drag.before);
        return;
      }

      const after = useDocumentStore.getState().slidesById[slideId]?.elements;
      if (after && after !== drag.before) {
        recordElementsSnapshotEntry(slideId, drag.before, after);
      }
    },
    [setSelection, slideId],
  );

  const copySelected = useCallback((): string | null => {
    const items = getCurrentSelected();
    if (items.length === 0) return null;
    return useClipboardStore.getState().copyElements(items);
  }, [getCurrentSelected]);

  const pasteClipboard = useCallback(() => {
    if (readOnly) return;
    const items = useClipboardStore.getState().elements;
    if (items.length === 0) return;
    const cloned = cloneElementsWithOffset(items);
    commitSlideElementsChange(slideId, (draft) => {
      draft.push(...cloned);
    });
    setSelection(cloned.map((el) => el.id));
  }, [readOnly, setSelection, slideId]);

  const duplicateSelected = useCallback(() => {
    if (readOnly) return;
    const items = getCurrentSelected();
    if (items.length === 0 || items.some((el) => Boolean(el.locked))) return;
    const cloned = cloneElementsWithOffset(items);
    commitSlideElementsChange(slideId, (draft) => {
      draft.push(...cloned);
    });
    setSelection(cloned.map((el) => el.id));
  }, [getCurrentSelected, readOnly, setSelection, slideId]);

  const deleteSelected = useCallback(() => {
    if (readOnly) return;
    const items = getCurrentSelected();
    if (items.length === 0 || items.some((el) => Boolean(el.locked))) return;
    const idSet = new Set(items.map((el) => el.id));
    commitSlideElementsChange(slideId, (draft) => {
      for (let i = draft.length - 1; i >= 0; i -= 1) {
        const el = draft[i];
        if (el && idSet.has(el.id)) {
          draft.splice(i, 1);
        }
      }
    });
    clearSelection();
  }, [clearSelection, getCurrentSelected, readOnly, slideId]);

  const groupSelected = useCallback(() => {
    if (readOnly) return;
    const ids = useSelectionStore.getState().selectedIds;
    if (ids.length < 2) return;
    const slide = useDocumentStore.getState().slidesById[slideId];
    if (!slide) return;
    const next = groupElements(slide.elements, ids);
    recordElementsSnapshotEntry(slideId, slide.elements, next);
    useDocumentStore.getState().replaceSlideElements(slideId, next);
  }, [readOnly, slideId]);

  const ungroupSelected = useCallback(() => {
    if (readOnly) return;
    const ids = useSelectionStore.getState().selectedIds;
    if (ids.length === 0) return;
    const slide = useDocumentStore.getState().slidesById[slideId];
    if (!slide) return;
    const next = ungroupElements(slide.elements, ids);
    recordElementsSnapshotEntry(slideId, slide.elements, next);
    useDocumentStore.getState().replaceSlideElements(slideId, next);
  }, [readOnly, slideId]);

  const toggleLockSelected = useCallback(() => {
    if (readOnly) return;
    const items = getCurrentSelected();
    if (items.length === 0) return;
    const slide = useDocumentStore.getState().slidesById[slideId];
    if (!slide) return;
    const shouldLock = !items.every((el) => Boolean(el.locked));
    const next = setElementsLocked(
      slide.elements,
      items.map((el) => el.id),
      shouldLock,
    );
    recordElementsSnapshotEntry(slideId, slide.elements, next);
    useDocumentStore.getState().replaceSlideElements(slideId, next);
  }, [getCurrentSelected, readOnly, slideId]);

  const reorderLayerSelected = useCallback(
    (action: LayerAction) => {
      if (readOnly) return;
      const items = getCurrentSelected();
      if (items.length === 0 || items.some((el) => Boolean(el.locked))) return;
      const slide = useDocumentStore.getState().slidesById[slideId];
      if (!slide) return;
      const next = reorderElementsLayer(
        slide.elements,
        items.map((el) => el.id),
        action,
      );
      recordElementsSnapshotEntry(slideId, slide.elements, next);
      useDocumentStore.getState().replaceSlideElements(slideId, next);
    },
    [getCurrentSelected, readOnly, slideId],
  );

  return {
    selectedIds,
    hasClipboard: clipboardCount > 0,
    marqueeRect,
    lassoPoints,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: (e: ReactPointerEvent<HTMLDivElement>, r: DOMRect) =>
      finishDrag(e, r, false),
    handlePointerCancel: (e: ReactPointerEvent<HTMLDivElement>, r: DOMRect) =>
      finishDrag(e, r, true),
    copySelected,
    pasteClipboard,
    duplicateSelected,
    deleteSelected,
    groupSelected,
    ungroupSelected,
    toggleLockSelected,
    reorderLayerSelected,
    selectOnly,
    clearSelection,
  };
}
