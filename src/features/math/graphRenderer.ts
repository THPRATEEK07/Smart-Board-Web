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

export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LegendItem {
  label: string;
  color: string;
}

export interface LegendChipPlacement {
  item: LegendItem;
  lines: string[];
  x: number;
  y: number;
  w: number;
  h: number;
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

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  n: 'ⁿ',
  x: 'ˣ',
  y: 'ʸ',
};

function toSuperscript(exp: string): string | null {
  let out = '';
  for (const ch of exp) {
    const sup = SUPERSCRIPTS[ch];
    if (!sup) return null;
    out += sup;
  }
  return out.length > 0 ? out : null;
}

/**
 * Formats caret powers like `x^2 - 2`, `x^3`, `x^(-2)` into crisp Unicode
 * superscripts (`x² − 2`, `x³`, `x⁻²`) for graph legends.
 */
export function formatMathPowers(expression: string): string {
  return expression
    .trim()
    .replace(/\^\(([^)]+)\)/g, (full, exp: string) => toSuperscript(exp.trim()) ?? full)
    .replace(/\^(-?[0-9nxy]+)/g, (full, exp: string) => toSuperscript(exp) ?? full)
    .replace(/\s-\s/g, ' − ')
    .replace(/\s*\*\s*/g, '·');
}

export function rectOverlapArea(a: BoxRect, b: BoxRect): number {
  const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ox * oy;
}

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

function wrapLegendText(
  text: string,
  maxWidth: number,
  measureWidth: (s: string) => number,
): string[] {
  if (measureWidth(text) <= maxWidth) return [text];
  const words = text.split(/(\s+)/);
  const lines: string[] = [];
  let cur = '';
  for (const tok of words) {
    if (cur.trim().length > 0 && measureWidth(cur + tok) > maxWidth) {
      lines.push(cur.trimEnd());
      cur = tok.trimStart();
    } else {
      cur += tok;
    }
  }
  if (cur.trim().length > 0) lines.push(cur.trimEnd());
  return lines.length > 0 ? lines : [text];
}

/**
 * Computes wrapped legend chips strictly below the plotting area.
 * Never truncates equations.
 */
export function computeLegendLayout(
  items: readonly LegendItem[],
  contentWidth: number,
  measureWidth: (s: string) => number,
  lineHeight: number,
  swatchW: number,
  colGap: number,
  rowGap: number,
): { placements: LegendChipPlacement[]; totalHeight: number } {
  if (items.length === 0) return { placements: [], totalHeight: 0 };
  const maxTextW = Math.max(80, contentWidth - swatchW - 12);
  const placements: LegendChipPlacement[] = [];
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;

  for (const item of items) {
    const lines = wrapLegendText(item.label, maxTextW, measureWidth);
    const textW = Math.max(...lines.map((l) => measureWidth(l)), 0);
    const chipW = Math.min(contentWidth, swatchW + 8 + textW + 8);
    const chipH = lines.length * lineHeight;

    if (cursorX > 0 && cursorX + chipW > contentWidth) {
      cursorX = 0;
      cursorY += rowHeight + rowGap;
      rowHeight = 0;
    }

    placements.push({ item, lines, x: cursorX, y: cursorY, w: chipW, h: chipH });
    cursorX += chipW + colGap;
    rowHeight = Math.max(rowHeight, chipH);
  }

  return { placements, totalHeight: cursorY + rowHeight };
}

/**
 * Places a point label box near `(dotX, dotY)` while avoiding overlaps with
 * axis tick numbers, other point dots, and already-placed labels.
 */
export function placePointLabel(
  dotX: number,
  dotY: number,
  labelW: number,
  labelH: number,
  bounds: BoxRect,
  obstacles: readonly BoxRect[],
): BoxRect {
  const offsets = [
    [12, -labelH - 8],
    [-labelW - 12, -labelH - 8],
    [12, 8],
    [-labelW - 12, 8],
    [-labelW / 2, -labelH - 12],
    [-labelW / 2, 12],
    [14, -labelH / 2],
    [-labelW - 14, -labelH / 2],
  ] as const;

  const rings = [1, 1.85, 2.75] as const;
  let best: BoxRect | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  const clampRect = (rx: number, ry: number): BoxRect => ({
    x: Math.max(bounds.x, Math.min(bounds.x + bounds.w - labelW, rx)),
    y: Math.max(bounds.y, Math.min(bounds.y + bounds.h - labelH, ry)),
    w: labelW,
    h: labelH,
  });

  for (const mult of rings) {
    for (const [dx, dy] of offsets) {
      const box = clampRect(dotX + dx * mult, dotY + dy * mult);
      let overlap = 0;
      for (const obs of obstacles) {
        overlap += rectOverlapArea(box, obs);
      }
      if (overlap === 0) {
        return box;
      }
      const distPenalty = (mult - 1) * 20;
      if (overlap + distPenalty < bestScore) {
        bestScore = overlap + distPenalty;
        best = box;
      }
    }
  }

  return best ?? clampRect(dotX + 12, dotY - labelH - 8);
}

export function drawGraphToCanvas(
  canvas: HTMLCanvasElement,
  functions: readonly GraphFunctionEntry[],
  range: GraphRange,
  angleMode: AngleMode = 'rad',
  points: readonly GraphPointEntry[] = [],
  pointOptions: GraphPointOptions = DEFAULT_POINT_OPTIONS,
): { errors: string[]; effectiveRange: GraphRange; plotArea: BoxRect; legendTop: number | null } {
  const effectiveRange = fitRangeToPoints(range, points);
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      errors: ['Could not draw graph.'],
      effectiveRange,
      plotArea: { x: 0, y: 0, w: width, h: height },
      legendTop: null,
    };
  }

  // Scale typography neatly between 640px preview and 1000px export PNG
  const uiScale = width / 640;

  // Compile functions upfront so we know exact legend height BEFORE computing plot area!
  const compiledEntries: Array<{ entry: GraphFunctionEntry; fn: (x: number) => number }> = [];
  const legendItems: LegendItem[] = [];
  const errors: string[] = [];

  for (const entry of functions) {
    if (!entry.expression.trim()) continue;
    const compiled = compileSafeFunction(entry.expression, angleMode);
    if (!compiled.ok) {
      errors.push(`${entry.expression}: ${compiled.error}`);
      continue;
    }
    compiledEntries.push({ entry, fn: compiled.fn });
    legendItems.push({
      label: `y = ${formatMathPowers(entry.expression)}`,
      color: entry.color,
    });
  }

  // Compute wrapped legend strip placed strictly BELOW the plotting area
  const sidePad = Math.round(46 * uiScale);
  const topPad = Math.round(30 * uiScale);
  const legendFontPx = Math.round(14 * uiScale);
  const legendLineH = Math.round(18 * uiScale);
  const legendSwatchW = Math.round(18 * uiScale);
  const legendColGap = Math.round(18 * uiScale);
  const legendRowGap = Math.round(6 * uiScale);
  const legendBarPadY = Math.round(10 * uiScale);

  ctx.font = `bold ${legendFontPx}px "Atkinson Hyperlegible", sans-serif`;
  const legendLayout = computeLegendLayout(
    legendItems,
    width - sidePad * 2,
    (s) => ctx.measureText(s).width,
    legendLineH,
    legendSwatchW,
    legendColGap,
    legendRowGap,
  );
  const legendBarHeight =
    legendItems.length > 0 ? legendLayout.totalHeight + legendBarPadY * 2 + Math.round(8 * uiScale) : 0;
  const legendTop = legendItems.length > 0 ? height - legendBarHeight - Math.round(8 * uiScale) : null;
  const bottomPad = Math.round(34 * uiScale) + (legendBarHeight > 0 ? legendBarHeight + Math.round(10 * uiScale) : 0);

  const plotArea: BoxRect = {
    x: sidePad,
    y: topPad,
    w: width - sidePad * 2,
    h: Math.max(120, height - topPad - bottomPad),
  };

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

  const toCanvasX = (x: number) => plotArea.x + ((x - xMin) / (xMax - xMin)) * plotArea.w;
  const toCanvasY = (y: number) => plotArea.y + ((yMax - y) / (yMax - yMin)) * plotArea.h;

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
  ctx.lineWidth = Math.max(1, 1.2 * uiScale);
  ctx.beginPath();
  for (let gx = Math.ceil(xMin / xStep) * xStep; gx <= xMax; gx += xStep) {
    const cx = toCanvasX(gx);
    ctx.moveTo(cx, plotArea.y);
    ctx.lineTo(cx, plotArea.y + plotArea.h);
  }
  for (let gy = Math.ceil(yMin / yStep) * yStep; gy <= yMax; gy += yStep) {
    const cy = toCanvasY(gy);
    ctx.moveTo(plotArea.x, cy);
    ctx.lineTo(plotArea.x + plotArea.w, cy);
  }
  ctx.stroke();

  // Axes
  const axisX = Math.max(plotArea.x, Math.min(plotArea.x + plotArea.w, toCanvasX(0)));
  const axisY = Math.max(plotArea.y, Math.min(plotArea.y + plotArea.h, toCanvasY(0)));
  ctx.strokeStyle = '#1B2028';
  ctx.lineWidth = Math.max(2, 2.2 * uiScale);
  ctx.beginPath();
  ctx.moveTo(plotArea.x, axisY);
  ctx.lineTo(plotArea.x + plotArea.w, axisY);
  ctx.moveTo(axisX, plotArea.y + plotArea.h);
  ctx.lineTo(axisX, plotArea.y);
  ctx.stroke();

  // Numeric tick labels (track their boxes as obstacles so point labels avoid them!)
  const tickFontPx = Math.round(12 * uiScale);
  ctx.font = `bold ${tickFontPx}px "Atkinson Hyperlegible", sans-serif`;
  ctx.fillStyle = '#4E5868';
  const obstacles: BoxRect[] = [];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let gx = Math.ceil(xMin / xStep) * xStep; gx <= xMax; gx += xStep) {
    if (Math.abs(gx) < 1e-9) continue;
    const text = String(gx);
    const tx = toCanvasX(gx);
    const ty = Math.min(plotArea.y + plotArea.h + Math.round(5 * uiScale), axisY + Math.round(6 * uiScale));
    ctx.fillText(text, tx, ty);
    const tw = ctx.measureText(text).width;
    obstacles.push({ x: tx - tw / 2 - 2, y: ty - 2, w: tw + 4, h: tickFontPx + 4 });
  }

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let gy = Math.ceil(yMin / yStep) * yStep; gy <= yMax; gy += yStep) {
    if (Math.abs(gy) < 1e-9) continue;
    const text = String(gy);
    const tx = Math.max(Math.round(38 * uiScale), axisX - Math.round(7 * uiScale));
    const ty = toCanvasY(gy);
    ctx.fillText(text, tx, ty);
    const tw = ctx.measureText(text).width;
    obstacles.push({ x: tx - tw - 2, y: ty - tickFontPx / 2 - 2, w: tw + 4, h: tickFontPx + 4 });
  }

  // Plot curves clipped strictly inside plotArea
  const samples = Math.max(240, Math.round(plotArea.w));
  ctx.save();
  ctx.beginPath();
  ctx.rect(plotArea.x, plotArea.y, plotArea.w, plotArea.h);
  ctx.clip();

  for (const { entry, fn } of compiledEntries) {
    ctx.strokeStyle = entry.color;
    ctx.lineWidth = Math.max(2.5, 3 * uiScale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    let penDown = false;
    let prevY = 0;
    const ySpan = yMax - yMin;

    for (let i = 0; i <= samples; i += 1) {
      const x = xMin + ((xMax - xMin) * i) / samples;
      const y = fn(x);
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
    ctx.lineWidth = Math.max(2.2, 2.5 * uiScale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // Draw point dots first and register them as obstacles for label placement
  const dotRadius = Math.max(5, Math.round(5.5 * uiScale));
  const placedDots = points.map((pt) => {
    const cx = toCanvasX(pt.x);
    const cy = toCanvasY(pt.y);
    obstacles.push({
      x: cx - dotRadius - 2,
      y: cy - dotRadius - 2,
      w: dotRadius * 2 + 4,
      h: dotRadius * 2 + 4,
    });
    return { pt, cx, cy };
  });

  // Smart non-overlapping point labels strictly above the legend bar
  const ptFontPx = Math.round(12.5 * uiScale);
  const labelBounds: BoxRect = {
    x: 8,
    y: 8,
    w: width - 16,
    h: (legendTop ?? height) - 16,
  };
  ctx.font = `bold ${ptFontPx}px "Atkinson Hyperlegible", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  for (const { pt, cx, cy } of placedDots) {
    const text = formatPointLabel(pt, pointOptions.showCoords);
    if (!text) continue;
    const textW = ctx.measureText(text).width;
    const padX = Math.round(6 * uiScale);
    const boxW = Math.ceil(textW + padX * 2);
    const boxH = Math.ceil(ptFontPx + 8 * uiScale);

    const box = placePointLabel(cx, cy, boxW, boxH, labelBounds, obstacles);
    obstacles.push(box);

    // Subtle leader line when label shifted away from dot
    const nearX = Math.max(box.x, Math.min(box.x + box.w, cx));
    const nearY = Math.max(box.y, Math.min(box.y + box.h, cy));
    if (Math.hypot(nearX - cx, nearY - cy) > dotRadius + 10 * uiScale) {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1, uiScale);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nearX, nearY);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = 'rgba(27, 32, 40, 0.14)';
    ctx.lineWidth = 1;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.fillStyle = '#1B2028';
    ctx.fillText(text, box.x + padX, box.y + box.h / 2);
  }

  // Draw dots on top of leader lines
  for (const { pt, cx, cy } of placedDots) {
    ctx.beginPath();
    ctx.arc(cx, cy, dotRadius + 2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
    ctx.fillStyle = pt.color;
    ctx.fill();
  }

  // Dedicated legend bar strictly BELOW the plotting area
  if (legendTop !== null && legendItems.length > 0) {
    const barX = Math.round(12 * uiScale);
    const barW = width - barX * 2;
    const barH = legendBarHeight;
    ctx.fillStyle = '#F6F7F9';
    ctx.strokeStyle = '#D5D9E0';
    ctx.lineWidth = Math.max(1, uiScale);
    ctx.fillRect(barX, legendTop, barW, barH);
    ctx.strokeRect(barX, legendTop, barW, barH);

    ctx.font = `bold ${legendFontPx}px "Atkinson Hyperlegible", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (const placement of legendLayout.placements) {
      const px = sidePad + placement.x;
      const py = legendTop + legendBarPadY + Math.round(4 * uiScale) + placement.y;
      ctx.fillStyle = placement.item.color;
      ctx.fillRect(
        px,
        py + Math.round(legendLineH / 2 - 2.5 * uiScale),
        legendSwatchW,
        Math.max(4, Math.round(5 * uiScale)),
      );
      ctx.fillStyle = '#1B2028';
      placement.lines.forEach((line, lineIdx) => {
        ctx.fillText(
          line,
          px + legendSwatchW + Math.round(7 * uiScale),
          py + lineIdx * legendLineH + legendLineH / 2,
        );
      });
    }
  }

  return { errors, effectiveRange, plotArea, legendTop };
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
  canvas.height = 720;
  drawGraphToCanvas(canvas, functions, range, angleMode, points, pointOptions);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!blob) return { error: 'Could not create graph image.' };
  return { blob, width: canvas.width, height: canvas.height };
}
