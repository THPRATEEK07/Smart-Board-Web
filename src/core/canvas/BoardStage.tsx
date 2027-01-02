import type Konva from 'konva';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Layer, Rect, Shape, Stage } from 'react-konva';
import type { Slide } from '../model';
import { useToolStore, useViewportStore } from '../store';
import {
  applyEndlessGridCss,
  drawBackgroundGridOnCanvas,
  drawEndlessGridOnCanvas,
  supportsCssEndlessGrid,
} from '../../features/slides/gridBackground';
import { clampScale, type Point2D, type ViewportState } from './coordinates';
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

const WHEEL_SETTLE_MS = 120;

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
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const zoomLabelRef = useRef<HTMLSpanElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const hasFittedRef = useRef(false);
  const lastContainerRef = useRef<{ width: number; height: number } | null>(null);

  const scale = useViewportStore((state) => state.scale);
  const offsetX = useViewportStore((state) => state.offsetX);
  const offsetY = useViewportStore((state) => state.offsetY);
  const fitToContainer = useViewportStore((state) => state.fitToContainer);
  const activeTool = useToolStore((state) => state.activeTool);

  const useCssGrid = isCanvas && supportsCssEndlessGrid(slide.background.pattern);

  // Imperative live viewport: updated at 60-120fps during wheel, pinch, and pan
  // via GPU CSS transform with ZERO React/Konva redraws per gesture frame.
  const liveViewportRef = useRef<ViewportState>({ scale, offsetX, offsetY });
  const gestureRef = useRef<{
    active: boolean;
    base: ViewportState;
    settleTimer: number | null;
    rebaseRaf: number | null;
  }>({
    active: false,
    base: { scale, offsetX, offsetY },
    settleTimer: null,
    rebaseRaf: null,
  });

  // Imperative pointer tracking for panning and two-finger pinch zoom.
  const panPointerIdRef = useRef<number | null>(null);
  const lastPanPointRef = useRef<Point2D | null>(null);
  const activeTouchPointersRef = useRef<Map<number, Point2D>>(new Map());
  const activeStylusIdRef = useRef<number | null>(null);
  const lastPinchRef = useRef<PinchState | null>(null);
  const isPinchingRef = useRef(false);

  const syncGridDom = useCallback(
    (vp: ViewportState, w?: number, h?: number) => {
      if (!isCanvas) return;
      const gridEl = gridRef.current;
      if (!gridEl) return;
      const cw = w ?? size.width;
      const ch = h ?? size.height;
      // Offset grid origin because the oversized grid div extends 50% beyond each edge
      // so panning/zooming via GPU transform never exposes blank edges mid-gesture.
      applyEndlessGridCss(
        gridEl,
        vp.scale,
        vp.offsetX + cw * 0.5,
        vp.offsetY + ch * 0.5,
        slide.background.color,
        slide.background.pattern ?? 'none',
      );
      gridEl.style.transformOrigin = `${cw * 0.5}px ${ch * 0.5}px`;
      gridEl.style.transform = '';
    },
    [isCanvas, size.height, size.width, slide.background.color, slide.background.pattern],
  );

  // Keep live ref, CSS grid, and imperative zoom badge aligned whenever the
  // committed store viewport changes (react-safe: zoomLabelRef has no React children).
  useEffect(() => {
    const vp = { scale, offsetX, offsetY };
    if (!gestureRef.current.active) {
      liveViewportRef.current = vp;
      gestureRef.current.base = vp;
      const wrapper = stageWrapperRef.current;
      if (wrapper) {
        wrapper.style.transform = '';
      }
      syncGridDom(liveViewportRef.current);
      if (zoomLabelRef.current) {
        zoomLabelRef.current.textContent = `${Math.round(scale * 100)}%`;
      }
    }
  }, [offsetX, offsetY, scale, showZoomControls, syncGridDom]);

  const applyGestureTransform = useCallback((next: ViewportState) => {
    liveViewportRef.current = next;
    if (!gestureRef.current.active) {
      gestureRef.current.active = true;
      gestureRef.current.base = {
        scale: useViewportStore.getState().scale,
        offsetX: useViewportStore.getState().offsetX,
        offsetY: useViewportStore.getState().offsetY,
      };
    }
    const base = gestureRef.current.base;
    const ratio = next.scale / Math.max(0.05, base.scale);
    const tx = next.offsetX - base.offsetX * ratio;
    const ty = next.offsetY - base.offsetY * ratio;
    const transformCss = `translate3d(${tx}px, ${ty}px, 0) scale(${ratio})`;

    const wrapper = stageWrapperRef.current;
    if (wrapper) {
      wrapper.style.transform = transformCss;
    }
    // Transform the pre-painted oversized grid div on the GPU too — ZERO
    // background-size / linear-gradient repaint during wheel, pinch, or pan!
    const gridEl = gridRef.current;
    if (gridEl) {
      gridEl.style.transform = transformCss;
    }
    if (zoomLabelRef.current) {
      zoomLabelRef.current.textContent = `${Math.round(next.scale * 100)}%`;
    }
  }, []);

  const commitGestureViewport = useCallback(() => {
    const g = gestureRef.current;
    if (g.settleTimer !== null) {
      window.clearTimeout(g.settleTimer);
      g.settleTimer = null;
    }
    if (g.rebaseRaf !== null) {
      window.cancelAnimationFrame(g.rebaseRaf);
      g.rebaseRaf = null;
    }
    if (!g.active) return;

    const finalVp = { ...liveViewportRef.current };
    g.active = false;
    g.base = finalVp;
    const wrapper = stageWrapperRef.current;
    if (wrapper) {
      wrapper.style.transform = '';
    }
    syncGridDom(finalVp);
    useViewportStore.getState().setViewport(finalVp);
  }, [syncGridDom]);

  const scheduleWheelSettle = useCallback(() => {
    const g = gestureRef.current;
    if (g.settleTimer !== null) {
      window.clearTimeout(g.settleTimer);
    }
    g.settleTimer = window.setTimeout(() => {
      g.settleTimer = null;
      commitGestureViewport();
    }, WHEEL_SETTLE_MS);
  }, [commitGestureViewport]);

  const maybeRebaseLargeGesture = useCallback(() => {
    const g = gestureRef.current;
    if (!g.active || g.rebaseRaf !== null) return;
    const base = g.base;
    const live = liveViewportRef.current;
    const ratio = live.scale / Math.max(0.05, base.scale);
    const tx = live.offsetX - base.offsetX * ratio;
    const ty = live.offsetY - base.offsetY * ratio;
    const w = Math.max(300, size.width);
    const h = Math.max(300, size.height);
    if (
      Math.abs(tx) > w * 0.48 ||
      Math.abs(ty) > h * 0.48 ||
      ratio > 2.6 ||
      ratio < 0.4
    ) {
      g.rebaseRaf = window.requestAnimationFrame(() => {
        g.rebaseRaf = null;
        if (!g.active) return;
        const snapshot = { ...liveViewportRef.current };
        g.base = snapshot;
        const wrapper = stageWrapperRef.current;
        if (wrapper) wrapper.style.transform = '';
        syncGridDom(snapshot);
        useViewportStore.getState().setViewport(snapshot);
      });
    }
  }, [size.height, size.width, syncGridDom]);

  useEffect(() => {
    const g = gestureRef.current;
    return () => {
      if (g.settleTimer !== null) window.clearTimeout(g.settleTimer);
      if (g.rebaseRaf !== null) window.cancelAnimationFrame(g.rebaseRaf);
    };
  }, []);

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
      commitGestureViewport();
      fitToContainer(size.width, size.height, slide.width, slide.height);
    }
  }, [commitGestureViewport, fitToContainer, fitVersion, size.height, size.width, slide.height, slide.width]);

  const handleResetScreen = useCallback(() => {
    commitGestureViewport();
    if (size.width > 0 && size.height > 0) {
      fitToContainer(size.width, size.height, slide.width, slide.height);
    }
    onResetPanels?.();
  }, [
    commitGestureViewport,
    fitToContainer,
    onResetPanels,
    size.height,
    size.width,
    slide.height,
    slide.width,
  ]);

  const handleZoomStep = useCallback(
    (factor: number) => {
      commitGestureViewport();
      const vp = useViewportStore.getState();
      const anchor = { x: size.width / 2, y: size.height / 2 };
      vp.zoomAtPoint(vp.scale * factor, anchor);
    },
    [commitGestureViewport, size.height, size.width],
  );

  const handleWheel = useCallback(
    (event: WheelEvent) => {
      event.preventDefault();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const current = liveViewportRef.current;

      if (event.ctrlKey || event.metaKey || useToolStore.getState().activeTool !== 'hand') {
        const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
        const nextScale = clampScale(current.scale * factor);
        const worldX = (anchor.x - current.offsetX) / current.scale;
        const worldY = (anchor.y - current.offsetY) / current.scale;
        applyGestureTransform({
          scale: nextScale,
          offsetX: anchor.x - worldX * nextScale,
          offsetY: anchor.y - worldY * nextScale,
        });
      } else {
        applyGestureTransform({
          scale: current.scale,
          offsetX: current.offsetX - event.deltaX,
          offsetY: current.offsetY - event.deltaY,
        });
      }
      maybeRebaseLargeGesture();
      scheduleWheelSettle();
    },
    [applyGestureTransform, maybeRebaseLargeGesture, scheduleWheelSettle],
  );

  // Attach wheel listener with { passive: false } so preventDefault() never warns
  // or triggers browser page zoom/scroll on trackpads and mice.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [handleWheel]);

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

    // Flush any pending wheel/pinch CSS transform BEFORE writing/erasing/selecting
    // so the pointer always hits the exact world coordinate under the pen tip.
    if (gestureRef.current.active) {
      commitGestureViewport();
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
          const current = liveViewportRef.current;
          const dx = nextPinch.midpoint.x - prevPinch.midpoint.x;
          const dy = nextPinch.midpoint.y - prevPinch.midpoint.y;
          const pannedX = current.offsetX + dx;
          const pannedY = current.offsetY + dy;
          const ratio = nextPinch.distance / prevPinch.distance;
          if (Number.isFinite(ratio) && ratio > 0) {
            const nextScale = clampScale(current.scale * ratio);
            const worldX = (nextPinch.midpoint.x - pannedX) / current.scale;
            const worldY = (nextPinch.midpoint.y - pannedY) / current.scale;
            applyGestureTransform({
              scale: nextScale,
              offsetX: nextPinch.midpoint.x - worldX * nextScale,
              offsetY: nextPinch.midpoint.y - worldY * nextScale,
            });
            maybeRebaseLargeGesture();
          }
          lastPinchRef.current = nextPinch;
        }
        return;
      }
    }

    if (panPointerIdRef.current === event.pointerId && lastPanPointRef.current) {
      const current = liveViewportRef.current;
      applyGestureTransform({
        scale: current.scale,
        offsetX: current.offsetX + (point.x - lastPanPointRef.current.x),
        offsetY: current.offsetY + (point.y - lastPanPointRef.current.y),
      });
      lastPanPointRef.current = point;
      maybeRebaseLargeGesture();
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
      if (activeTouchPointersRef.current.size < 2 && isPinchingRef.current) {
        isPinchingRef.current = false;
        lastPinchRef.current = null;
        commitGestureViewport();
      }
    }

    if (panPointerIdRef.current === event.pointerId) {
      panPointerIdRef.current = null;
      lastPanPointRef.current = null;
      if (el.hasPointerCapture?.(event.pointerId)) {
        el.releasePointerCapture(event.pointerId);
      }
      commitGestureViewport();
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

  const layerDpr =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={containerRef}
        data-testid="board-stage-container"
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
          backgroundColor: isCanvas ? slide.background.color : undefined,
        }}
      >
        {useCssGrid ? (
          <div
            ref={gridRef}
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={{
              left: '-50%',
              top: '-50%',
              width: '200%',
              height: '200%',
              willChange: 'transform',
            }}
          />
        ) : null}

        <div
          ref={stageWrapperRef}
          className="absolute inset-0 origin-top-left"
          style={{ willChange: 'transform' }}
        >
          {size.width > 0 && size.height > 0 ? (
            <Stage
              width={size.width}
              height={size.height}
              scaleX={scale}
              scaleY={scale}
              x={offsetX}
              y={offsetY}
              pixelRatio={layerDpr}
            >
              {/* Layer 1: Background (never listens to pointer events) */}
              {!useCssGrid ? (
                <Layer listening={false}>
                  {isCanvas ? (
                    slide.background.pattern === 'isometric' ? (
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
                    ) : null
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
              ) : null}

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
      </div>

      {showZoomControls ? (
        <ZoomControls
          compact={compact}
          zoomLabelRef={zoomLabelRef}
          onZoomIn={() => handleZoomStep(1.25)}
          onZoomOut={() => handleZoomStep(1 / 1.25)}
          onResetScreen={handleResetScreen}
        />
      ) : null}
    </div>
  );
}
