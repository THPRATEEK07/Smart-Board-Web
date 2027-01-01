import { formatDecimal } from './exactFormat';
import { compileSafeFunction, type AngleMode } from './safeMath';

export interface GraphFunctionEntry {
  id: string;
  expression: string;
  color: string;
}

export interface GraphPointEntry {
  id: string;
  x: number;
  y: number;
  rawX: string;
  rawY: string;
  label: string;
  color: string;
}

export interface GraphPointOptions {
  connectPoints: boolean;
  closeShape: boolean;
  showCoords: boolean;
}

export interface GraphRange {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export const GRAPH_COLORS = [
  '#1D5CD7',
  '#C62828',
  '#1E7A46',
  '#D96B00',
  '#6D28D9',
] as const;

export const DEFAULT_POINT_OPTIONS: GraphPointOptions = {
  connectPoints: false,
  closeShape: false,
  showCoords: true,
};

/**
 * Expands the graph range with comfortable padding so every plotted point is visible.
 */
export function fitRangeToPoints(
  base: GraphRange,
  points: readonly GraphPointEntry[],
): GraphRange {
  if (points.length === 0) return base;
  let xMin = Math.min(base.xMin, base.xMax - 1);
  let xMax = Math.max(base.xMax, xMin + 1);
  let yMin = Math.min(base.yMin, base.yMax - 1);
  let yMax = Math.max(base.yMax, yMin + 1);

  const pXMin = Math.min(...points.map((p) => p.x));
  const pXMax = Math.max(...points.map((p) => p.x));
  const pYMin = Math.min(...points.map((p) => p.y));
  const pYMax = Math.max(...points.map((p) => p.y));

  const xPad = Math.max(1, (pXMax - pXMin) * 0.15);
  const yPad = Math.max(1, (pYMax - pYMin) * 0.15);

  if (pXMin < xMin) xMin = Math.floor(pXMin - xPad);
  if (pXMax > xMax) xMax = Math.ceil(pXMax + xPad);
  if (pYMin < yMin) yMin = Math.floor(pYMin - yPad);
  if (pYMax > yMax) yMax = Math.ceil(pYMax + yPad);

  return { xMin, xMax, yMin, yMax };
}

export function formatPointLabel(
  point: Pick<GraphPointEntry, 'label' | 'x' | 'y' | 'rawX' | 'rawY'>,
  showCoords: boolean,
): string {
  const name = point.label.trim();
  if (!showCoords) return name;
  const xText = point.rawX.includes('/') ? point.rawX.trim() : formatDecimal(point.x, 3);
  const yText = point.rawY.includes('/') ? point.rawY.trim() : formatDecimal(point.y, 3);
  const coords = `(${xText}, ${yText})`;
  return name ? `${name} ${coords}` : coords;
}

export function drawGraphToCanvas(
  canvas: HTMLCanvasElement,
  functions: readonly GraphFunctionEntry[],
  range: GraphRange,
  angleMode: AngleMode = 'rad',
  points: readonly GraphPointEntry[] = [],
  pointOptions: GraphPointOptions = DEFAULT_POINT_OPTIONS,
): { errors: string[]; effectiveRange: GraphRange } {
  const effectiveRange = fitRangeToPoints(range, points);
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { errors: ['Could not draw graph.'], effectiveRange };

  const xMin = effectiveRange.xMin;
  const xMax =
    effectiveRange.xMax > effectiveRange.xMin
      ? effectiveRange.xMax
      : effectiveRange.xMin + 1;
  const yMin = effectiveRange.yMin;
  const yMax =
    effectiveRange.yMax > effectiveRange.yMin
      ? effectiveRange.yMax
      : effectiveRange.yMin + 1;

  const pad = 56;
  const plotW = width - pad * 2;
  const plotH = height - pad * 2;

  const toCanvasX = (x: number) => pad + ((x - xMin) / (xMax - xMin)) * plotW;
  const toCanvasY = (y: number) => pad + ((yMax - y) / (yMax - yMin)) * plotH;

  // Clean white card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#D5D9E0';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Subtle integer/major gridlines
  const xStep = Math.max(1, Math.round((xMax - xMin) / 10));
  const yStep = Math.max(1, Math.round((yMax - yMin) / 10));

  ctx.strokeStyle = 'rgba(29, 92, 215, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.font = 'bold 18px "Atkinson Hyperlegible", sans-serif';
  ctx.fillStyle = '#4E5868';

  ctx.beginPath();
  for (let gx = Math.ceil(xMin / xStep) * xStep; gx <= xMax; gx += xStep) {
    const cx = toCanvasX(gx);
    ctx.moveTo(cx, pad);
    ctx.lineTo(cx, height - pad);
  }
  for (let gy = Math.ceil(yMin / yStep) * yStep; gy <= yMax; gy += yStep) {
    const cy = toCanvasY(gy);
    ctx.moveTo(pad, cy);
    ctx.lineTo(width - pad, cy);
  }
  ctx.stroke();

  // Axes
  const axisX = Math.max(pad, Math.min(width - pad, toCanvasX(0)));
  const axisY = Math.max(pad, Math.min(height - pad, toCanvasY(0)));
  ctx.strokeStyle = '#1B2028';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pad, axisY);
  ctx.lineTo(width - pad, axisY);
  ctx.moveTo(axisX, height - pad);
  ctx.lineTo(axisX, pad);
  ctx.stroke();

  // Numeric tick labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let gx = Math.ceil(xMin / xStep) * xStep; gx <= xMax; gx += xStep) {
    if (Math.abs(gx) < 1e-9) continue;
    ctx.fillText(String(gx), toCanvasX(gx), Math.min(height - 28, axisY + 8));
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let gy = Math.ceil(yMin / yStep) * yStep; gy <= yMax; gy += yStep) {
    if (Math.abs(gy) < 1e-9) continue;
    ctx.fillText(String(gy), Math.max(46, axisX - 10), toCanvasY(gy));
  }

  // Plot each function cleanly
  const errors: string[] = [];
  const samples = Math.max(240, Math.round(plotW));

  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, plotW, plotH);
  ctx.clip();

  const legendItems: Array<{ label: string; color: string }> = [];

  for (const entry of functions) {
    if (!entry.expression.trim()) continue;
    const compiled = compileSafeFunction(entry.expression, angleMode);
    if (!compiled.ok) {
      errors.push(`${entry.expression}: ${compiled.error}`);
      continue;
    }
    legendItems.push({ label: `y = ${entry.expression.trim()}`, color: entry.color });

    ctx.strokeStyle = entry.color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    let penDown = false;
    let prevY = 0;
    const ySpan = yMax - yMin;

    for (let i = 0; i <= samples; i += 1) {
      const x = xMin + ((xMax - xMin) * i) / samples;
      const y = compiled.fn(x);
      if (!Number.isFinite(y)) {
        penDown = false;
        continue;
      }
      if (penDown && Math.abs(y - prevY) > ySpan * 2) {
        penDown = false;
      }
      const cx = toCanvasX(x);
      const cy = toCanvasY(y);
      if (!penDown) {
        ctx.moveTo(cx, cy);
        penDown = true;
      } else {
        ctx.lineTo(cx, cy);
      }
      prevY = y;
    }
    ctx.stroke();
  }

  // Connect points in order (and optionally close into a filled polygon)
  if (points.length >= 2 && (pointOptions.connectPoints || pointOptions.closeShape)) {
    ctx.beginPath();
    points.forEach((pt, idx) => {
      const cx = toCanvasX(pt.x);
      const cy = toCanvasY(pt.y);
      if (idx === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    if (pointOptions.closeShape && points.length >= 3) {
      ctx.closePath();
      ctx.fillStyle = 'rgba(29, 92, 215, 0.14)';
      ctx.fill();
    }
    ctx.strokeStyle = '#6D28D9';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // Plotted point markers & labels (drawn unclipped near edges with smart clamping)
  if (points.length > 0) {
    ctx.font = 'bold 17px "Atkinson Hyperlegible", sans-serif';
    ctx.textBaseline = 'middle';
    for (const pt of points) {
      const cx = toCanvasX(pt.x);
      const cy = toCanvasY(pt.y);
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();

      const text = formatPointLabel(pt, pointOptions.showCoords);
      if (!text) continue;
      const textW = ctx.measureText(text).width;
      const pillW = textW + 12;
      const placeLeft = cx + 14 + pillW > width - 8;
      const lx = placeLeft ? Math.max(8, cx - 12 - pillW) : cx + 12;
      const ly = Math.max(18, Math.min(height - 18, cy - 14));

      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fillRect(lx, ly - 12, pillW, 24);
      ctx.fillStyle = '#1B2028';
      ctx.textAlign = 'left';
      ctx.fillText(text, lx + 6, ly);
    }
  }

  // Legend pill top-right
  if (legendItems.length > 0) {
    ctx.font = 'bold 20px "Atkinson Hyperlegible", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lx = width - pad - 220;
    let ly = pad + 20;
    for (const item of legendItems) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(lx - 10, ly - 15, 224, 30);
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, ly - 4, 22, 8);
      ctx.fillStyle = '#1B2028';
      ctx.fillText(item.label.slice(0, 18), lx + 30, ly);
      ly += 34;
    }
  }

  return { errors, effectiveRange };
}

export async function renderGraphToPngBlob(
  functions: readonly GraphFunctionEntry[],
  range: GraphRange,
  angleMode: AngleMode = 'rad',
  points: readonly GraphPointEntry[] = [],
  pointOptions: GraphPointOptions = DEFAULT_POINT_OPTIONS,
): Promise<{ blob: Blob; width: number; height: number } | { error: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 680;
  drawGraphToCanvas(canvas, functions, range, angleMode, points, pointOptions);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!blob) return { error: 'Could not create graph image.' };
  return { blob, width: canvas.width, height: canvas.height };
}
