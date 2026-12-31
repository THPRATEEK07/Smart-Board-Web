import { compileSafeFunction, type AngleMode } from './safeMath';

export interface GraphFunctionEntry {
  id: string;
  expression: string;
  color: string;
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

export function drawGraphToCanvas(
  canvas: HTMLCanvasElement,
  functions: readonly GraphFunctionEntry[],
  range: GraphRange,
  angleMode: AngleMode = 'rad',
): { errors: string[] } {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { errors: ['Could not draw graph.'] };

  const xMin = range.xMin;
  const xMax = range.xMax > range.xMin ? range.xMax : range.xMin + 1;
  const yMin = range.yMin;
  const yMax = range.yMax > range.yMin ? range.yMax : range.yMin + 1;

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
      // Break curve across asymptotes (e.g. tan(x), 1/x).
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
  ctx.restore();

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

  return { errors };
}

export async function renderGraphToPngBlob(
  functions: readonly GraphFunctionEntry[],
  range: GraphRange,
  angleMode: AngleMode = 'rad',
): Promise<{ blob: Blob; width: number; height: number } | { error: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 680;
  drawGraphToCanvas(canvas, functions, range, angleMode);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!blob) return { error: 'Could not create graph image.' };
  return { blob, width: canvas.width, height: canvas.height };
}
