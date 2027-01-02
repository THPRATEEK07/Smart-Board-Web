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

/**
 * Draws an endless repeating grid covering an arbitrary world-space rectangle
 * `[minX, minY] → [minX + width, minY + height]` for Big canvas boards.
 */
export function drawEndlessGridOnCanvas(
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
  minX: number,
  minY: number,
  width: number,
  height: number,
  backgroundColor: string,
  pattern: BackgroundPattern = 'none',
): void {
  if (!pattern || pattern === 'none') return;
  const maxX = minX + width;
  const maxY = minY + height;
  const colors = getGridColors(backgroundColor);

  if (pattern === 'square' || pattern === 'graph') {
    const step = pattern === 'graph' ? 24 : 60;
    const majorEvery = pattern === 'graph' ? 5 : 0;
    // Cap density if zoomed far out so we never draw tens of thousands of lines.
    if (width / step > 260 || height / step > 260) {
      if (!majorEvery) return;
    } else {
      const startX = Math.floor(minX / step) * step;
      const startY = Math.floor(minY / step) * step;
      ctx.lineWidth = pattern === 'graph' ? 1 : 1.5;
      ctx.strokeStyle = colors.minor;
      ctx.beginPath();
      for (let x = startX; x <= maxX; x += step) {
        if (majorEvery && Math.round(x / step) % majorEvery === 0) continue;
        ctx.moveTo(x, minY);
        ctx.lineTo(x, maxY);
      }
      for (let y = startY; y <= maxY; y += step) {
        if (majorEvery && Math.round(y / step) % majorEvery === 0) continue;
        ctx.moveTo(minX, y);
        ctx.lineTo(maxX, y);
      }
      ctx.stroke();
    }

    if (majorEvery) {
      const mStep = step * majorEvery;
      const startX = Math.floor(minX / mStep) * mStep;
      const startY = Math.floor(minY / mStep) * mStep;
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors.major;
      ctx.beginPath();
      for (let x = startX; x <= maxX; x += mStep) {
        ctx.moveTo(x, minY);
        ctx.lineTo(x, maxY);
      }
      for (let y = startY; y <= maxY; y += mStep) {
        ctx.moveTo(minX, y);
        ctx.lineTo(maxX, y);
      }
      ctx.stroke();
    }
    return;
  }

  if (pattern === 'dot') {
    const step = 60;
    if (width / step > 100 || height / step > 100) return;
    const startX = Math.floor(minX / step) * step;
    const startY = Math.floor(minY / step) * step;
    ctx.fillStyle = colors.major;
    ctx.beginPath();
    for (let x = startX; x <= maxX; x += step) {
      for (let y = startY; y <= maxY; y += step) {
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
    if (width / dx > 160 || height / step > 160) return;
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = colors.minor;
    ctx.beginPath();
    const startX = Math.floor(minX / dx) * dx;
    for (let x = startX; x <= maxX; x += dx) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
    }
    const slope = Math.tan(Math.PI / 6);
    const firstK = Math.floor((minY - maxX * slope) / step) - 1;
    const lastK = Math.ceil((maxY - minX * slope) / step) + 1;
    for (let k = firstK; k <= lastK; k += 1) {
      const y0 = k * step;
      ctx.moveTo(minX, y0 + minX * slope);
      ctx.lineTo(maxX, y0 + maxX * slope);
    }
    const firstK2 = Math.floor((minY + minX * slope) / step) - 1;
    const lastK2 = Math.ceil((maxY + maxX * slope) / step) + 1;
    for (let k = firstK2; k <= lastK2; k += 1) {
      const y0 = k * step;
      ctx.moveTo(minX, y0 - minX * slope);
      ctx.lineTo(maxX, y0 - maxX * slope);
    }
    ctx.stroke();
  }
}

/**
 * Returns true if the given endless background pattern is rendered via pure
 * GPU-composited CSS gradients (0 ms canvas redraw during pan/zoom).
 */
export function supportsCssEndlessGrid(pattern: BackgroundPattern | undefined): boolean {
  return pattern === 'square' || pattern === 'graph' || pattern === 'dot';
}

/**
 * Applies a crisp CSS repeating background matching the world-space grid on
 * Big canvas boards. Updating these properties on a DOM element during wheel,
 * pinch, and pan gestures avoids redrawing Layer 1 on every frame.
 */
export function applyEndlessGridCss(
  el: HTMLElement,
  scale: number,
  offsetX: number,
  offsetY: number,
  backgroundColor: string,
  pattern: BackgroundPattern = 'none',
): void {
  el.style.backgroundColor = backgroundColor;
  if (!supportsCssEndlessGrid(pattern)) {
    el.style.backgroundImage = 'none';
    el.style.backgroundSize = '';
    el.style.backgroundPosition = '';
    return;
  }

  const colors = getGridColors(backgroundColor);
  const safeScale = Math.max(0.05, scale);

  if (pattern === 'square') {
    const px = 60 * safeScale;
    if (px < 8) {
      el.style.backgroundImage = 'none';
      return;
    }
    const lineW = Math.max(1, Math.min(2, 1.5 * safeScale));
    el.style.backgroundImage = [
      `linear-gradient(to right, ${colors.minor} ${lineW}px, transparent ${lineW}px)`,
      `linear-gradient(to bottom, ${colors.minor} ${lineW}px, transparent ${lineW}px)`,
    ].join(', ');
    el.style.backgroundSize = `${px}px ${px}px`;
    el.style.backgroundPosition = `${offsetX}px ${offsetY}px`;
    return;
  }

  if (pattern === 'graph') {
    const minorPx = 24 * safeScale;
    const majorPx = 120 * safeScale;
    const majorLine = Math.max(1, Math.min(2.5, 2 * safeScale));
    const minorLine = Math.max(1, Math.min(1.5, safeScale));
    const layers: string[] = [];
    const sizes: string[] = [];
    const positions: string[] = [];
    if (minorPx >= 8) {
      layers.push(
        `linear-gradient(to right, ${colors.minor} ${minorLine}px, transparent ${minorLine}px)`,
        `linear-gradient(to bottom, ${colors.minor} ${minorLine}px, transparent ${minorLine}px)`,
      );
      sizes.push(`${minorPx}px ${minorPx}px`, `${minorPx}px ${minorPx}px`);
      positions.push(`${offsetX}px ${offsetY}px`, `${offsetX}px ${offsetY}px`);
    }
    if (majorPx >= 10) {
      layers.push(
        `linear-gradient(to right, ${colors.major} ${majorLine}px, transparent ${majorLine}px)`,
        `linear-gradient(to bottom, ${colors.major} ${majorLine}px, transparent ${majorLine}px)`,
      );
      sizes.push(`${majorPx}px ${majorPx}px`, `${majorPx}px ${majorPx}px`);
      positions.push(`${offsetX}px ${offsetY}px`, `${offsetX}px ${offsetY}px`);
    }
    el.style.backgroundImage = layers.length > 0 ? layers.join(', ') : 'none';
    el.style.backgroundSize = sizes.join(', ');
    el.style.backgroundPosition = positions.join(', ');
    return;
  }

  if (pattern === 'dot') {
    const px = 60 * safeScale;
    if (px < 10) {
      el.style.backgroundImage = 'none';
      return;
    }
    const r = Math.max(1.1, Math.min(4.5, 3.5 * safeScale));
    el.style.backgroundImage = `radial-gradient(circle, ${colors.major} ${r}px, transparent ${r + 0.5}px)`;
    el.style.backgroundSize = `${px}px ${px}px`;
    el.style.backgroundPosition = `${offsetX - px / 2}px ${offsetY - px / 2}px`;
  }
}
