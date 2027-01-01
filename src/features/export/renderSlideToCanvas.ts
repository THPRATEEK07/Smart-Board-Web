import { getStrokeOutline, traceSmoothOutline } from '../../core/canvas/strokeGeometry';
import {
  assertNever,
  type BoardImageElement,
  type ShapeElement,
  type Slide,
  type Stroke,
  type TextElement,
} from '../../core/model';
import { getAssetUrl } from '../../core/persistence/assets';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import { computeAngleGeometry } from '../shapes/angleGeometry';
import { buildShapeSpec, hexToRgba, isFillableShape } from '../shapes/shapePaths';
import { drawBackgroundGridOnCanvas } from '../slides/gridBackground';
import {
  ensureFontsForTextElement,
  resolveCanvasFontString,
} from '../text/fontCatalog';
import { wrapTextParagraph } from '../text/measureTextBounds';
import { resolveTextBackdropColor } from '../text/textBackdrop';

async function loadHtmlImage(assetId: string): Promise<HTMLImageElement | null> {
  const url = await getAssetUrl(assetId);
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const cr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  sw: number,
) {
  const lineW = Math.max(4, sw * 0.8);
  const headLen = Math.max(16, sw * 2);
  const headW = Math.max(14, sw * 1.8);
  const angle = Math.atan2(y2 - y1, x2 - x1);

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const halfW = headW / 2;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle) + halfW * Math.sin(angle),
    y2 - headLen * Math.sin(angle) - halfW * Math.cos(angle),
  );
  ctx.lineTo(
    x2 - headLen * Math.cos(angle) - halfW * Math.sin(angle),
    y2 - headLen * Math.sin(angle) + halfW * Math.cos(angle),
  );
  ctx.closePath();
  ctx.fill();
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  element: ShapeElement,
  backgroundColor: string,
) {
  const color = resolveVisibleStrokeColor(element.color, backgroundColor);
  const resolvedFill =
    element.fillColor && isFillableShape(element.shape)
      ? hexToRgba(
          resolveVisibleStrokeColor(element.fillColor, backgroundColor),
          element.fillOpacity ?? 0.35,
        )
      : undefined;
  const sw = element.strokeWidth;
  const dash = [sw * 2.2, sw * 1.6];

  ctx.save();
  ctx.globalAlpha = element.opacity;
  ctx.translate(element.x, element.y);
  ctx.rotate((element.rotation * Math.PI) / 180);
  ctx.scale(element.scaleX, element.scaleY);

  if (element.shape === 'angle') {
    const g = computeAngleGeometry(element);
    ctx.strokeStyle = color;
    ctx.lineWidth = sw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.vertex.x, g.vertex.y);
    ctx.lineTo(g.arm1End.x, g.arm1End.y);
    ctx.moveTo(g.vertex.x, g.vertex.y);
    ctx.lineTo(g.arm2End.x, g.arm2End.y);
    ctx.stroke();

    if (g.sweepDeg > 0.5) {
      const startRad = (-g.arm2Deg * Math.PI) / 180;
      const endRad = startRad + (g.sweepDeg * Math.PI) / 180;
      ctx.lineWidth = Math.max(3, sw * 0.55);
      ctx.beginPath();
      ctx.arc(g.vertex.x, g.vertex.y, g.arcRadius, startRad, endRad, false);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(g.labelPos.x, g.labelPos.y);
    ctx.rotate((-element.rotation * Math.PI) / 180);
    ctx.fillStyle = color;
    ctx.font = 'bold 28px "Atkinson Hyperlegible", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(g.sweepDeg)}°`, 0, 0);
    ctx.restore();
    ctx.restore();
    return;
  }

  const spec = buildShapeSpec(element.shape, element.width, element.height, element.customPoints);

  if (spec.fillSilhouette && resolvedFill) {
    const sil = spec.fillSilhouette;
    ctx.fillStyle = resolvedFill;
    ctx.beginPath();
    ctx.moveTo(sil.start[0], sil.start[1]);
    for (const seg of sil.segments) {
      if (seg.kind === 'L') ctx.lineTo(seg.x, seg.y);
      else ctx.quadraticCurveTo(seg.cx, seg.cy, seg.x, seg.y);
    }
    ctx.closePath();
    ctx.fill();
  }

  if (spec.roundedRect) {
    drawRoundedRectPath(
      ctx,
      spec.roundedRect.x,
      spec.roundedRect.y,
      spec.roundedRect.w,
      spec.roundedRect.h,
      spec.roundedRect.r,
    );
    if (resolvedFill) {
      ctx.fillStyle = resolvedFill;
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = sw;
    ctx.setLineDash([]);
    ctx.stroke();
  }

  for (const e of spec.ellipses) {
    ctx.beginPath();
    ctx.ellipse(e.cx, e.cy, Math.max(1, e.rx), Math.max(1, e.ry), 0, 0, Math.PI * 2);
    if (!spec.fillSilhouette && !e.dashed && resolvedFill) {
      ctx.fillStyle = resolvedFill;
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = sw;
    ctx.setLineDash(e.dashed ? dash : []);
    ctx.stroke();
  }

  for (const p of spec.polylines) {
    if (p.points.length < 4) continue;
    ctx.beginPath();
    ctx.moveTo(p.points[0] ?? 0, p.points[1] ?? 0);
    for (let i = 2; i < p.points.length - 1; i += 2) {
      ctx.lineTo(p.points[i] ?? 0, p.points[i + 1] ?? 0);
    }
    if (p.closed) ctx.closePath();
    if (!spec.fillSilhouette && p.closed && resolvedFill) {
      ctx.fillStyle = resolvedFill;
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = p.dashed ? Math.max(3, sw * 0.7) : sw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(p.dashed ? dash : []);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  for (const [x1, y1, x2, y2] of spec.arrows) {
    drawArrow(ctx, x1, y1, x2, y2, color, sw);
  }

  for (const c of spec.curves) {
    ctx.beginPath();
    ctx.moveTo(c.points[0], c.points[1]);
    ctx.quadraticCurveTo(c.points[2], c.points[3], c.points[4], c.points[5]);
    ctx.strokeStyle = color;
    ctx.lineWidth = c.dashed ? Math.max(3, sw * 0.7) : sw;
    ctx.lineCap = 'round';
    ctx.setLineDash(c.dashed ? dash : []);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (const lbl of spec.labels) {
    ctx.font = `bold ${lbl.size ?? 24}px "Atkinson Hyperlegible", sans-serif`;
    ctx.fillText(lbl.text, lbl.x, lbl.y);
  }

  ctx.restore();
}

function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  backgroundColor: string,
) {
  const hasPressure = stroke.points.some((pt) => pt.pressure !== 0.5);
  const outline = getStrokeOutline(stroke.points, stroke.width, {
    simulatePressure: !hasPressure,
    last: true,
    tool: stroke.tool,
  });
  const fill = resolveVisibleStrokeColor(stroke.color, backgroundColor);
  const effectiveOpacity =
    stroke.tool === 'pencil' ? Math.min(1, stroke.opacity * 0.78) : stroke.opacity;

  ctx.save();
  ctx.globalAlpha = effectiveOpacity;
  ctx.translate(stroke.x, stroke.y);
  ctx.rotate((stroke.rotation * Math.PI) / 180);
  ctx.scale(stroke.scaleX, stroke.scaleY);
  ctx.fillStyle = fill;
  traceSmoothOutline(ctx, outline);
  ctx.fill();
  ctx.restore();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  element: TextElement,
  backgroundColor: string,
) {
  const fill = resolveVisibleStrokeColor(element.color, backgroundColor);
  const lineH = element.fontSize * 1.35;
  const align = element.align ?? 'left';

  ctx.save();
  ctx.globalAlpha = element.opacity;
  ctx.translate(element.x, element.y);
  ctx.rotate((element.rotation * Math.PI) / 180);
  ctx.scale(element.scaleX, element.scaleY);
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.font = resolveCanvasFontString(element);
  ctx.textBaseline = 'top';
  ctx.textAlign = align;

  const anchorX =
    align === 'center' ? element.width / 2 : align === 'right' ? element.width : 0;

  // Browser Canvas 2D handles full OpenType Devanagari/Hindi shaping cleanly.
  const measureWidth = (s: string) => ctx.measureText(s).width;
  const wrappedLines: string[] = [];
  for (const para of element.text.split(/\r?\n/)) {
    wrappedLines.push(
      ...wrapTextParagraph(para, element.width, element.fontSize, measureWidth),
    );
  }
  wrappedLines.forEach((line, idx) => {
    const y = idx * lineH;
    ctx.fillText(line, anchorX, y);
    if (element.underline && line.length > 0) {
      const w = ctx.measureText(line).width;
      const startX =
        align === 'center' ? anchorX - w / 2 : align === 'right' ? anchorX - w : anchorX;
      ctx.lineWidth = Math.max(1.5, element.fontSize * 0.065);
      ctx.beginPath();
      ctx.moveTo(startX, y + element.fontSize * 1.12);
      ctx.lineTo(startX + w, y + element.fontSize * 1.12);
      ctx.stroke();
    }
  });
  ctx.restore();
}

async function drawImage(
  ctx: CanvasRenderingContext2D,
  element: BoardImageElement,
) {
  const img = await loadHtmlImage(element.assetId);
  if (!img) return;
  ctx.save();
  ctx.globalAlpha = element.opacity;
  ctx.translate(element.x, element.y);
  ctx.rotate((element.rotation * Math.PI) / 180);
  ctx.scale(element.scaleX, element.scaleY);
  if (element.crop) {
    const c = element.crop;
    ctx.drawImage(
      img,
      img.naturalWidth * c.x,
      img.naturalHeight * c.y,
      img.naturalWidth * c.width,
      img.naturalHeight * c.height,
      0,
      0,
      element.width,
      element.height,
    );
  } else {
    ctx.drawImage(img, 0, 0, element.width, element.height);
  }
  ctx.restore();
}

/**
 * Renders a complete slide (background, grid, images/crops, shapes/fills,
 * Hindi/multilingual text, and strokes) onto an offscreen Canvas 2D context.
 */
export async function renderSlideToCanvas(
  slide: Slide,
  pixelScale = 1,
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined') {
    const textElements = slide.elements.filter(
      (el): el is TextElement => el.type === 'text',
    );
    if (textElements.length > 0) {
      await Promise.all(textElements.map((el) => ensureFontsForTextElement(el)));
    }
    if (document.fonts?.ready) {
      await document.fonts.ready.catch(() => undefined);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(slide.width * pixelScale));
  canvas.height = Math.max(1, Math.round(slide.height * pixelScale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create export canvas.');

  ctx.scale(pixelScale, pixelScale);
  ctx.fillStyle = slide.background.color;
  ctx.fillRect(0, 0, slide.width, slide.height);
  drawBackgroundGridOnCanvas(
    ctx,
    slide.width,
    slide.height,
    slide.background.color,
    slide.background.pattern,
  );

  for (const el of slide.elements) {
    switch (el.type) {
      case 'image':
        await drawImage(ctx, el);
        break;
      case 'shape':
        drawShape(ctx, el, slide.background.color);
        break;
      case 'text':
        drawText(
          ctx,
          el,
          resolveTextBackdropColor(el, slide.elements, slide.background.color),
        );
        break;
      case 'stroke':
        drawStroke(ctx, el, slide.background.color);
        break;
      default:
        assertNever(el);
    }
  }

  return canvas;
}
