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
  type StrokeTool,
} from '../model';
import { useToolStore, useViewportStore } from '../store';
import { screenToSlide } from './coordinates';
import {
  getStrokeOutline,
  simplifyForFreehand,
  traceSmoothOutline,
} from './strokeGeometry';
import { getEffectiveStrokeWidth } from './zoomSizing';

export interface UseLiveDrawingOptions {
  backgroundColor: string;
  isCanvas?: boolean;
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
 * renders the live stroke with smooth quadratic Bezier curves once per
 * requestAnimationFrame on the top Konva layer, and commits the stroke using
 * spacing-preserving simplification so live and finished strokes match closely.
 */
export function useLiveDrawing({
  backgroundColor,
  isCanvas = false,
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
  const liveShapeRef = useRef<Konva.Shape | null>(null);
  const liveOutlineRef = useRef<number[][]>([]);
  const rafIdRef = useRef<number | null>(null);
  const strokeMetaRef = useRef<{
    tool: StrokeTool;
    color: string;
    width: number;
    opacity: number;
  } | null>(null);

  const clearLiveLayer = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    liveOutlineRef.current = [];
    if (liveShapeRef.current) {
      liveShapeRef.current.destroy();
      liveShapeRef.current = null;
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
        last: true,
        tool: meta.tool,
      });
      liveOutlineRef.current = outline;
      const visibleColor = resolveVisibleStrokeColor(meta.color, backgroundColor);
      const effectiveOpacity =
        meta.tool === 'pencil' ? Math.min(1, meta.opacity * 0.78) : meta.opacity;

      if (!liveShapeRef.current) {
        liveShapeRef.current = new Konva.Shape({
          fill: visibleColor,
          opacity: effectiveOpacity,
          listening: false,
          perfectDrawEnabled: false,
          sceneFunc: (ctx, shape) => {
            traceSmoothOutline(ctx, liveOutlineRef.current);
            ctx.fillShape(shape);
          },
        });
        layer.add(liveShapeRef.current);
      } else {
        liveShapeRef.current.fill(visibleColor);
        liveShapeRef.current.opacity(effectiveOpacity);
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
      const vpScale = useViewportStore.getState().scale;
      strokeMetaRef.current = {
        tool: toolState.writingTool,
        color: toolState.color,
        width: getEffectiveStrokeWidth(toolState.strokeWidth, vpScale, isCanvas),
        opacity: toolState.opacity,
      };
      scheduleDraw();
    },
    [isCanvas, onEraseAtPoint, readOnly, scheduleDraw],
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

      const committedPoints = simplifyForFreehand(
        rawPoints,
        STROKE_SIMPLIFICATION_TOLERANCE,
      );
      const stroke: Stroke = {
        id: createId(),
        type: 'stroke',
        tool: meta.tool,
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: meta.opacity,
        color: meta.color,
        width: meta.width,
        points: committedPoints,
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
