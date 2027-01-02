import { MIN_VIEWPORT_SCALE } from './coordinates';

function safeCanvasScale(scale: number): number {
  return Math.max(MIN_VIEWPORT_SCALE, scale);
}

/**
 * On Big canvas boards, converts a screen-pixel size into world/canvas units so
 * new strokes, text, and shapes look the same size on screen at any zoom level
 * and then scale naturally when zooming afterwards. Page boards stay unchanged.
 */
export function getZoomCompensatedSize(
  screenSize: number,
  scale: number,
  isCanvas: boolean,
): number {
  if (!isCanvas) return screenSize;
  return screenSize / safeCanvasScale(scale);
}

export function getEffectiveStrokeWidth(
  toolWidth: number,
  scale: number,
  isCanvas: boolean,
): number {
  if (!isCanvas) return toolWidth;
  return Math.max(0.25, Math.min(800, toolWidth / safeCanvasScale(scale)));
}

export function getEffectiveTextSize(
  fontSize: number,
  scale: number,
  isCanvas: boolean,
): number {
  if (!isCanvas) return fontSize;
  return Math.max(2, Math.min(1200, Math.round(fontSize / safeCanvasScale(scale))));
}

export function getEffectiveShapeMetrics(
  defaultWidth: number,
  defaultHeight: number,
  strokeWidth: number,
  scale: number,
  isCanvas: boolean,
): { width: number; height: number; strokeWidth: number } {
  if (!isCanvas) {
    return {
      width: defaultWidth,
      height: defaultHeight,
      strokeWidth: Math.max(4, strokeWidth),
    };
  }
  const s = safeCanvasScale(scale);
  return {
    width: Math.max(12, Math.min(48000, defaultWidth / s)),
    height: Math.max(12, Math.min(48000, defaultHeight / s)),
    strokeWidth: Math.max(0.5, Math.min(600, Math.max(4, strokeWidth) / s)),
  };
}
