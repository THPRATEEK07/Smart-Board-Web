import type Konva from 'konva';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { Layer, Rect, Shape, Stage } from 'react-konva';
import type { Slide } from '../model';
import { useToolStore, useViewportStore } from '../store';
import {
  drawBackgroundGridOnCanvas,
  drawEndlessGridOnCanvas,
} from '../../features/slides/gridBackground';
import { clampScale, type Point2D } from './coordinates';
import { ZoomControls } from './ZoomControls';

export interface BoardStageProps {
  slide: Slide;
  isCanvas?: boolean;
  compact?: boolean;
  fitVersion?: number;
  onResetPanels?: () => void;
  onStylusAutoEnabled?: () => void;
  committedChildren?: React.ReactNode;
  selectionChildren?: React.ReactNode;
  liveLayerRef?: React.RefObject<Konva.Layer | null>;
  onStagePointerDown?: (
    event: ReactPointerEvent<HTMLDivElement>,
    containerRect: DOMRect,
  ) => void;
  onStagePointerMove?: (
    event: ReactPointerEvent<HTMLDivElement>,
    containerRect: DOMRect,
  ) => void;
  onStagePointerUp?: (
    event: ReactPointerEvent<HTMLDivElement>,
    containerRect: DOMRect,
  ) => void;
  onStagePointerCancel?: (
    event: ReactPointerEvent<HTMLDivElement>,
    containerRect?: DOMRect,
  ) => void;
  showZoomControls?: boolean;
}

interface PinchState {
  distance: number;
  midpoint: Point2D;
}

function getTwoPointerInfo(pointers: Map<number, Point2D>): PinchState | null {
  if (pointers.size < 2) return null;
  const values = Array.from(pointers.values());
  const first = values[0];
  const second = values[1];
  if (!first || !second) return null;
  return {
    distance: Math.hypot(second.x - first.x, second.y - first.y),
    midpoint: {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
    },
  };
}

export function BoardStage({
  slide,
  isCanvas = false,
  compact = false,
  fitVersion = 0,
  onResetPanels,
  onStylusAutoEnabled,
  committedChildren,
  selectionChildren,
  liveLayerRef,
  onStagePointerDown,
  onStagePointerMove,
  onStagePointerUp,
  onStagePointerCancel,
  showZoomControls = true,
}: BoardStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const hasFittedRef = useRef(false);
  const lastContainerRef = useRef<{ width: number; height: number } | null>(null);

  const scale = useViewportStore((state) => state.scale);
  const offsetX = useViewportStore((state) => state.offsetX);
  const offsetY = useViewportStore((state) => state.offsetY);
  const panBy = useViewportStore((state) => state.panBy);
  const zoomAtPoint = useViewportStore((state) => state.zoomAtPoint);
  const fitToContainer = useViewportStore((state) => state.fitToContainer);
  const activeTool = useToolStore((state) => state.activeTool);

  // Imperative pointer tracking for panning and two-finger pinch zoom.
  const panPointerIdRef = useRef<number | null>(null);
  const lastPanPointRef = useRef<Point2D | null>(null);
  const activeTouchPointersRef = useRef<Map<number, Point2D>>(new Map());
  const activeStylusIdRef = useRef<number | null>(null);
  const lastPinchRef = useRef<PinchState | null>(null);
  const isPinchingRef = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = (width: number, height: number) => {
      if (width <= 0 || height <= 0) return;
      setSize({ width, height });
      useViewportStore.getState().setContainerSize(width, height);
      const prev = lastContainerRef.current;
      const rotated =
        prev !== null &&
        ((prev.width > prev.height && width < height) ||
          (prev.width < prev.height && width > height));
      const drasticResize =
        prev !== null &&
        (Math.abs(width - prev.width) / Math.max(1, prev.width) > 0.25 ||
          Math.abs(height - prev.height) / Math.max(1, prev.height) > 0.25);

      if (!hasFittedRef.current || (!isCanvas && (rotated || drasticResize))) {
        hasFittedRef.current = true;
        fitToContainer(width, height, slide.width, slide.height);
      }
      lastContainerRef.current = { width, height };
    };

    const rect = el.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      updateSize(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(el);

    return () => observer.disconnect();
  }, [fitToContainer, isCanvas, slide.width, slide.height]);

  useEffect(() => {
    if (fitVersion > 0 && size.width > 0 && size.height > 0) {
      fitToContainer(size.width, size.height, slide.width, slide.height);
    }
  }, [fitToContainer, fitVersion, size.height, size.width, slide.height, slide.width]);

  const handleResetScreen = useCallback(() => {
    if (size.width > 0 && size.height > 0) {
      fitToContainer(size.width, size.height, slide.width, slide.height);
    }
    onResetPanels?.();
  }, [
    fitToContainer,
    onResetPanels,
    size.height,
    size.width,
    slide.height,
    slide.width,
  ]);

  const handleZoomStep = useCallback(
    (factor: number) => {
      const anchor = { x: size.width / 2, y: size.height / 2 };
      zoomAtPoint(scale * factor, anchor);
    },
    [scale, size.height, size.width, zoomAtPoint],
  );

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };

    if (event.ctrlKey || event.metaKey || activeTool !== 'hand') {
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      zoomAtPoint(clampScale(scale * factor), anchor);
    } else {
      panBy(-event.deltaX, -event.deltaY);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const toolState = useToolStore.getState();

    // Auto-enable palm rejection the first time a real stylus touches the screen.
    if (event.pointerType === 'pen') {
      activeStylusIdRef.current = event.pointerId;
      if (!toolState.fingerModeManuallySet && toolState.drawWithFinger) {
        toolState.setDrawWithFinger(false, false);
        onStylusAutoEnabled?.();
      }
    }

    if (event.pointerType === 'touch') {
      // Ignore palm/finger touches completely while a stylus is actively writing.
      if (activeStylusIdRef.current !== null) return;

      activeTouchPointersRef.current.set(event.pointerId, point);
      if (activeTouchPointersRef.current.size >= 2) {
        // Two fingers always pan/zoom and cancel any just-started stroke.
        isPinchingRef.current = true;
        panPointerIdRef.current = null;
        lastPinchRef.current = getTwoPointerInfo(activeTouchPointersRef.current);
        onStagePointerCancel?.(event);
        return;
      }

      // Palm rejection mode: single finger scrolls/pans instead of drawing/erasing.
      if (
        !toolState.drawWithFinger &&
        (toolState.activeTool === 'pen' || toolState.activeTool === 'eraser')
      ) {
        el.setPointerCapture?.(event.pointerId);
        panPointerIdRef.current = event.pointerId;
        lastPanPointRef.current = point;
        return;
      }
    }

    if (activeTool === 'hand' || event.button === 1) {
      el.setPointerCapture?.(event.pointerId);
      panPointerIdRef.current = event.pointerId;
      lastPanPointRef.current = point;
      return;
    }

    onStagePointerDown?.(event, rect);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };

    if (
      event.pointerType === 'touch' &&
      activeTouchPointersRef.current.has(event.pointerId)
    ) {
      activeTouchPointersRef.current.set(event.pointerId, point);
      if (isPinchingRef.current) {
        const nextPinch = getTwoPointerInfo(activeTouchPointersRef.current);
        const prevPinch = lastPinchRef.current;
        if (nextPinch && prevPinch && prevPinch.distance > 0) {
          panBy(
            nextPinch.midpoint.x - prevPinch.midpoint.x,
            nextPinch.midpoint.y - prevPinch.midpoint.y,
          );
          const ratio = nextPinch.distance / prevPinch.distance;
          if (Number.isFinite(ratio) && ratio > 0) {
            zoomAtPoint(scale * ratio, nextPinch.midpoint);
          }
          lastPinchRef.current = nextPinch;
        }
        return;
      }
    }

    if (panPointerIdRef.current === event.pointerId && lastPanPointRef.current) {
      panBy(point.x - lastPanPointRef.current.x, point.y - lastPanPointRef.current.y);
      lastPanPointRef.current = point;
      return;
    }

    onStagePointerMove?.(event, rect);
  };

  const finishPointer = (
    event: ReactPointerEvent<HTMLDivElement>,
    cancelled: boolean,
  ) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    if (event.pointerType === 'pen' && activeStylusIdRef.current === event.pointerId) {
      activeStylusIdRef.current = null;
    }

    if (event.pointerType === 'touch') {
      activeTouchPointersRef.current.delete(event.pointerId);
      if (activeTouchPointersRef.current.size < 2) {
        isPinchingRef.current = false;
        lastPinchRef.current = null;
      }
    }

    if (panPointerIdRef.current === event.pointerId) {
      panPointerIdRef.current = null;
      lastPanPointRef.current = null;
      if (el.hasPointerCapture?.(event.pointerId)) {
        el.releasePointerCapture(event.pointerId);
      }
      return;
    }

    if (cancelled) {
      onStagePointerCancel?.(event, rect);
    } else {
      onStagePointerUp?.(event, rect);
    }
  };

  const cursorClass =
    activeTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'select'
        ? 'cursor-default'
        : activeTool === 'text'
          ? 'cursor-text'
          : 'cursor-crosshair';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={containerRef}
        data-testid="board-stage-container"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishPointer(event, false)}
        onPointerCancel={(event) => finishPointer(event, true)}
        onContextMenu={(event) => event.preventDefault()}
        className={`relative h-full w-full overflow-hidden select-none ${cursorClass}`}
        style={{
          touchAction: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
          zIndex: 'var(--sb-z-board)',
        }}
      >
        {size.width > 0 && size.height > 0 ? (
          <Stage
            width={size.width}
            height={size.height}
            scaleX={scale}
            scaleY={scale}
            x={offsetX}
            y={offsetY}
          >
            {/* Layer 1: Background (never listens to pointer events) */}
            <Layer listening={false}>
              {isCanvas ? (
                <>
                  <Rect
                    x={-offsetX / Math.max(0.05, scale) - 40}
                    y={-offsetY / Math.max(0.05, scale) - 40}
                    width={size.width / Math.max(0.05, scale) + 80}
                    height={size.height / Math.max(0.05, scale) + 80}
                    fill={slide.background.color}
                  />
                  {slide.background.pattern && slide.background.pattern !== 'none' ? (
                    <Shape
                      listening={false}
                      sceneFunc={(ctx) => {
                        const s = Math.max(0.05, scale);
                        drawEndlessGridOnCanvas(
                          ctx._context,
                          -offsetX / s,
                          -offsetY / s,
                          size.width / s,
                          size.height / s,
                          slide.background.color,
                          slide.background.pattern,
                        );
                      }}
                    />
                  ) : null}
                </>
              ) : (
                <>
                  <Rect
                    x={0}
                    y={0}
                    width={slide.width}
                    height={slide.height}
                    fill={slide.background.color}
                    shadowColor="rgba(27, 32, 40, 0.16)"
                    shadowBlur={24}
                    shadowOffsetY={8}
                  />
                  {slide.background.pattern && slide.background.pattern !== 'none' ? (
                    <Shape
                      listening={false}
                      sceneFunc={(ctx) => {
                        drawBackgroundGridOnCanvas(
                          ctx._context,
                          slide.width,
                          slide.height,
                          slide.background.color,
                          slide.background.pattern,
                        );
                      }}
                    />
                  ) : null}
                </>
              )}
            </Layer>

            {/* Layer 2: Committed content (unclipped on Big canvas!) */}
            <Layer
              listening={false}
              {...(isCanvas
                ? {}
                : {
                    clipX: 0,
                    clipY: 0,
                    clipWidth: slide.width,
                    clipHeight: slide.height,
                  })}
            >
              {committedChildren}
            </Layer>

            {/* Layer 3: Selection overlay */}
            <Layer listening={false}>{selectionChildren}</Layer>

            {/* Layer 4: Live / laser layer drawn imperatively outside React state */}
            <Layer
              ref={liveLayerRef}
              listening={false}
              {...(isCanvas
                ? {}
                : {
                    clipX: 0,
                    clipY: 0,
                    clipWidth: slide.width,
                    clipHeight: slide.height,
                  })}
            />
          </Stage>
        ) : null}
      </div>

      {showZoomControls ? (
        <ZoomControls
          compact={compact}
          onZoomIn={() => handleZoomStep(1.25)}
          onZoomOut={() => handleZoomStep(1 / 1.25)}
          onResetScreen={handleResetScreen}
        />
      ) : null}
    </div>
  );
}
