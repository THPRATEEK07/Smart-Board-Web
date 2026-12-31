import type { BackgroundPattern } from '../../core/model';
import { isDarkColor } from '../../shared/tokens/contrast';

export const BACKGROUND_PATTERNS: readonly { id: BackgroundPattern; label: string }[] = [
  { id: 'none', label: 'Plain' },
  { id: 'square', label: 'Square' },
  { id: 'dot', label: 'Dot' },
  { id: 'isometric', label: 'Isometric' },
  { id: 'graph', label: 'Graph' },
] as const;

export interface GridColors {
  minor: string;
  major: string;
}

export function getGridColors(backgroundColor: string): GridColors {
  if (isDarkColor(backgroundColor)) {
    return {
      minor: 'rgba(255, 255, 255, 0.14)',
      major: 'rgba(255, 255, 255, 0.30)',
    };
  }
  return {
    minor: 'rgba(29, 92, 215, 0.13)',
    major: 'rgba(29, 92, 215, 0.28)',
  };
}

/**
 * Draws square, dot, isometric, or graph paper onto any Canvas 2D context.
 * Reused by Konva Layer 1 and PNG/PDF export so exports match the board 1:1.
 */
export function drawBackgroundGridOnCanvas(
  ctx: CanvasRenderingContext2D | {
    beginPath: () => void;
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
    arc: (x: number, y: number, r: number, s: number, e: number) => void;
    stroke: () => void;
    fill: () => void;
    strokeStyle: string | CanvasGradient | CanvasPattern;
    fillStyle: string | CanvasGradient | CanvasPattern;
    lineWidth: number;
  },
  width: number,
  height: number,
  backgroundColor: string,
  pattern: BackgroundPattern = 'none',
): void {
  if (!pattern || pattern === 'none') return;
  const colors = getGridColors(backgroundColor);

  if (pattern === 'square' || pattern === 'graph') {
    const step = pattern === 'graph' ? 24 : 60;
    const majorEvery = pattern === 'graph' ? 5 : 0;

    ctx.lineWidth = pattern === 'graph' ? 1 : 1.5;
    ctx.strokeStyle = colors.minor;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      if (majorEvery && Math.round(x / step) % majorEvery === 0) continue;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
      if (majorEvery && Math.round(y / step) % majorEvery === 0) continue;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    if (majorEvery) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors.major;
      ctx.beginPath();
      for (let x = 0; x <= width; x += step * majorEvery) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += step * majorEvery) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    }
    return;
  }

  if (pattern === 'dot') {
    const step = 60;
    ctx.fillStyle = colors.major;
    ctx.beginPath();
    for (let x = step / 2; x < width; x += step) {
      for (let y = step / 2; y < height; y += step) {
        ctx.moveTo(x + 3.5, y);
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    return;
  }

  if (pattern === 'isometric') {
    const step = 64;
    const dx = step * Math.cos(Math.PI / 6);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = colors.minor;
    ctx.beginPath();
    // Vertical lines
    for (let x = 0; x <= width; x += dx) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    // 30-degree diagonals both ways
    const slope = Math.tan(Math.PI / 6);
    const total = height + width * slope;
    for (let y0 = -width * slope; y0 <= total; y0 += step) {
      ctx.moveTo(0, y0);
      ctx.lineTo(width, y0 + width * slope);
      ctx.moveTo(0, y0);
      ctx.lineTo(width, y0 - width * slope);
    }
    ctx.stroke();
  }
}
