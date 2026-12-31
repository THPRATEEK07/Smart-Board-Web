import Konva from 'konva';
import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { createId } from '../../shared/utils/id';
import {
  STROKE_SIMPLIFICATION_TOLERANCE,
  type Stroke,
  type StrokePoint,
} from '../model';
import { useToolStore, useViewportStore } from '../store';
import { screenToSlide, simplifyStrokePoints } from './coordinates';
import { flattenOutline, getStrokeOutline } from './strokeGeometry';

export interface UseLiveDrawingOptions {
  backgroundColor: string;
  readOnly?: boolean;
  onCommitStroke: (stroke: Stroke) => void;
  onEraseAtPoint?: (slidePoint: { x: number; y: number }) => void;
  onEraseEnd?: () => void;
}

function readNormalizedPressure(event: PointerEvent): {
  pressure: number;
  hasRealPressure: boolean;
} {
  if (event.pointerType === 'pen' && event.pressure > 0) {
    return { pressure: Math.min(1, event.pressure), hasRealPressure: true };
  }
  // Mouse and many touchscreens report 0 or constant 0.5 pressure.
  if (event.pressure > 0 && event.pressure !== 0.5) {
    return { pressure: Math.min(1, event.pressure), hasRealPressure: true };
  }
  return { pressure: 0.5, hasRealPressure: false };
}

function extractSlidePoint(
  event: PointerEvent,
  containerRect: DOMRect,
): { point: StrokePoint; hasRealPressure: boolean } {
  const viewport = useViewportStore.getState();
  const screenPoint = {
    x: event.clientX - containerRect.left,
    y: event.clientY - containerRect.top,
  };
  const slidePoint = screenToSlide(screenPoint, viewport);
  const { pressure, hasRealPressure } = readNormalizedPressure(event);
  return {
    point: {
      x: slidePoint.x,
      y: slidePoint.y,
      pressure,
      ...(event.tiltX ? { tiltX: event.tiltX } : {}),
      ...(event.tiltY ? { tiltY: event.tiltY } : {}),
    },
    hasRealPressure,
  };
}

/**
 * Imperative drawing pipeline: collects points into refs (never React state),
 * renders the live stroke once per requestAnimationFrame on the dedicated top
 * Konva layer, and commits one simplified element on pointerup.
 */
export function useLiveDrawing({
  backgroundColor,
  readOnly = false,
  onCommitStroke,
  onEraseAtPoint,
  onEraseEnd,
}: UseLiveDrawingOptions) {
  const liveLayerRef = useRef<Konva.Layer | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeModeRef = useRef<'pen' | 'eraser' | null>(null);
  const pointsRef = useRef<StrokePoint[]>([]);
  const hasRealPressureRef = useRef(false);
  const liveLineRef = useRef<Konva.Line | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const strokeMetaRef = useRef<{
    color: string;
    width: number;
    opacity: number;
  } | null>(null);

  const clearLiveLayer = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (liveLineRef.current) {
      liveLineRef.current.destroy();
      liveLineRef.current = null;
    }
    liveLayerRef.current?.batchDraw();
  }, []);

  useEffect(() => {
    return () => {
      clearLiveLayer();
    };
  }, [clearLiveLayer]);

  const scheduleDraw = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const layer = liveLayerRef.current;
      const meta = strokeMetaRef.current;
      const pts = pointsRef.current;
      if (!layer || !meta || pts.length === 0) return;

      const outline = getStrokeOutline(pts, meta.width, {
        simulatePressure: !hasRealPressureRef.current,
        last: false,
      });
      const flat = flattenOutline(outline);
      const visibleColor = resolveVisibleStrokeColor(meta.color, backgroundColor);

      if (!liveLineRef.current) {
        liveLineRef.current = new Konva.Line({
          points: flat,
          fill: visibleColor,
          opacity: meta.opacity,
          closed: true,
          listening: false,
          perfectDrawEnabled: false,
        });
        layer.add(liveLineRef.current);
      } else {
        liveLineRef.current.points(flat);
        liveLineRef.current.fill(visibleColor);
        liveLineRef.current.opacity(meta.opacity);
      }
      layer.batchDraw();
    });
  }, [backgroundColor]);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (readOnly) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      const toolState = useToolStore.getState();
      if (toolState.activeTool !== 'pen' && toolState.activeTool !== 'eraser') {
        return;
      }

      event.currentTarget.setPointerCapture?.(event.pointerId);
      activePointerIdRef.current = event.pointerId;
      activeModeRef.current = toolState.activeTool;

      if (toolState.activeTool === 'eraser') {
        const { point } = extractSlidePoint(event.nativeEvent, rect);
        onEraseAtPoint?.({ x: point.x, y: point.y });
        return;
      }

      const { point, hasRealPressure } = extractSlidePoint(event.nativeEvent, rect);
      hasRealPressureRef.current = hasRealPressure;
      pointsRef.current = [point];
      strokeMetaRef.current = {
        color: toolState.color,
        width: toolState.strokeWidth,
        opacity: toolState.opacity,
      };
      scheduleDraw();
    },
    [onEraseAtPoint, readOnly, scheduleDraw],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (activePointerIdRef.current !== event.pointerId) return;

      if (activeModeRef.current === 'eraser') {
        const { point } = extractSlidePoint(event.nativeEvent, rect);
        onEraseAtPoint?.({ x: point.x, y: point.y });
        return;
      }

      if (activeModeRef.current !== 'pen') return;

      const nativeEvent = event.nativeEvent;
      const coalesced =
        typeof nativeEvent.getCoalescedEvents === 'function'
          ? nativeEvent.getCoalescedEvents()
          : [];
      const samples = coalesced.length > 0 ? coalesced : [nativeEvent];

      for (const sample of samples) {
        const { point, hasRealPressure } = extractSlidePoint(sample, rect);
        if (hasRealPressure) hasRealPressureRef.current = true;
        pointsRef.current.push(point);
      }
      scheduleDraw();
    },
    [onEraseAtPoint, scheduleDraw],
  );

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (activePointerIdRef.current !== event.pointerId) return;

      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      const mode = activeModeRef.current;
      activePointerIdRef.current = null;
      activeModeRef.current = null;

      if (mode === 'eraser') {
        onEraseEnd?.();
        return;
      }

      if (mode !== 'pen') return;

      const meta = strokeMetaRef.current;
      const rawPoints = pointsRef.current;
      if (rawPoints.length > 0) {
        const { point } = extractSlidePoint(event.nativeEvent, rect);
        const last = rawPoints[rawPoints.length - 1];
        if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 0.5) {
          rawPoints.push(point);
        }
      }

      pointsRef.current = [];
      strokeMetaRef.current = null;
      clearLiveLayer();

      if (!meta || rawPoints.length === 0) return;

      const simplified = simplifyStrokePoints(
        rawPoints,
        STROKE_SIMPLIFICATION_TOLERANCE,
      );
      const stroke: Stroke = {
        id: createId(),
        type: 'stroke',
        tool: 'pen',
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: meta.opacity,
        color: meta.color,
        width: meta.width,
        points: simplified,
      };
      onCommitStroke(stroke);
    },
    [clearLiveLayer, onCommitStroke, onEraseEnd],
  );

  const handlePointerCancel = useCallback(() => {
    if (activeModeRef.current === 'eraser') {
      onEraseEnd?.();
    }
    activePointerIdRef.current = null;
    activeModeRef.current = null;
    pointsRef.current = [];
    strokeMetaRef.current = null;
    clearLiveLayer();
  }, [clearLiveLayer, onEraseEnd]);

  return {
    liveLayerRef,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
  };
}
