import Konva from 'konva';
import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useViewportStore } from '../store';
import { screenToSlide } from './coordinates';

interface LaserSample {
  x: number;
  y: number;
  t: number;
}

const TRAIL_LIFETIME_MS = 900;

/**
 * Imperative fading laser pointer rendered exclusively on Konva's live layer.
 * Never writes to the document store or undo history.
 */
export function useLaserPointer(liveLayerRef: React.RefObject<Konva.Layer | null>) {
  const activePointerIdRef = useRef<number | null>(null);
  const samplesRef = useRef<LaserSample[]>([]);
  const shapeRef = useRef<Konva.Shape | null>(null);
  const rafRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    samplesRef.current = [];
    if (shapeRef.current) {
      shapeRef.current.destroy();
      shapeRef.current = null;
    }
    liveLayerRef.current?.batchDraw();
  }, [liveLayerRef]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  const scheduleFrame = useCallback(() => {
    if (rafRef.current !== null) return;
    const tick = () => {
      rafRef.current = null;
      const layer = liveLayerRef.current;
      if (!layer) return;

      const now = performance.now();
      samplesRef.current = samplesRef.current.filter((s) => now - s.t < TRAIL_LIFETIME_MS);
      if (samplesRef.current.length === 0) {
        if (shapeRef.current) {
          shapeRef.current.destroy();
          shapeRef.current = null;
        }
        layer.batchDraw();
        return;
      }

      if (!shapeRef.current) {
        shapeRef.current = new Konva.Shape({
          listening: false,
          perfectDrawEnabled: false,
          sceneFunc: (ctx) => {
            const list = samplesRef.current;
            if (list.length === 0) return;
            const currentNow = performance.now();

            for (let i = 1; i < list.length; i += 1) {
              const prev = list[i - 1];
              const curr = list[i];
              if (!prev || !curr) continue;
              const age = (currentNow - curr.t) / TRAIL_LIFETIME_MS;
              const alpha = Math.max(0, 1 - age);
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(curr.x, curr.y);
              ctx.strokeStyle = `rgba(220, 38, 38, ${alpha * 0.7})`;
              ctx.lineWidth = Math.max(2, 14 * alpha);
              ctx.lineCap = 'round';
              ctx.stroke();
            }

            const tip = list[list.length - 1];
            if (tip) {
              const age = (currentNow - tip.t) / TRAIL_LIFETIME_MS;
              const alpha = Math.max(0, 1 - age);
              ctx.beginPath();
              ctx.arc(tip.x, tip.y, 12, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(239, 68, 68, ${alpha * 0.45})`;
              ctx.fill();
              ctx.beginPath();
              ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
              ctx.fill();
            }
          },
        });
        layer.add(shapeRef.current);
      }

      layer.batchDraw();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [liveLayerRef]);

  const addPoint = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      const vp = useViewportStore.getState();
      const pt = screenToSlide(
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        vp,
      );
      samplesRef.current.push({ x: pt.x, y: pt.y, t: performance.now() });
      scheduleFrame();
    },
    [scheduleFrame],
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      event.currentTarget.setPointerCapture?.(event.pointerId);
      activePointerIdRef.current = event.pointerId;
      samplesRef.current = [];
      addPoint(event, rect);
    },
    [addPoint],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, rect: DOMRect) => {
      if (activePointerIdRef.current !== event.pointerId) return;
      addPoint(event, rect);
    },
    [addPoint],
  );

  const handlePointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    activePointerIdRef.current = null;
  }, []);

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel: handlePointerUp,
  };
}
