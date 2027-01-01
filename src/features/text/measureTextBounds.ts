import type { TextFontId } from '../../core/model';
import { resolveFontFamilyCss } from './fontCatalog';

export interface MeasuredTextBounds {
  width: number;
  height: number;
  fontSize: number;
}

const LINE_HEIGHT_MULTIPLIER = 1.35;

/**
 * Wraps a single paragraph into visual lines fitting within `maxWidth`.
 * Uses Canvas 2D `measureText` in browsers and a safe proportional width
 * estimate in headless Node/jsdom environments.
 */
export function wrapTextParagraph(
  paragraph: string,
  maxWidth: number,
  fontSize: number,
  measureWidth: (s: string) => number,
): string[] {
  if (!paragraph) return [''];
  const words = paragraph.split(/(\s+)/);
  const lines: string[] = [];
  let current = '';

  for (const token of words) {
    const candidate = current + token;
    if (current.trim().length > 0 && measureWidth(candidate) > maxWidth) {
      lines.push(current.trimEnd());
      const trimmedToken = token.trimStart();
      if (measureWidth(trimmedToken) > maxWidth && fontSize > 0) {
        let chunk = '';
        for (const ch of trimmedToken) {
          if (chunk.length > 0 && measureWidth(chunk + ch) > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = trimmedToken;
      }
    } else {
      current = candidate;
    }
  }
  if (current.length > 0 || lines.length === 0) {
    lines.push(current.trimEnd());
  }
  return lines;
}

let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx !== undefined) return cachedMeasureCtx;
  if (typeof document === 'undefined') {
    cachedMeasureCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx && typeof ctx.measureText === 'function' && ctx.measureText('M').width > 0) {
      cachedMeasureCtx = ctx;
      return ctx;
    }
  } catch {
    // Headless DOM without canvas support.
  }
  cachedMeasureCtx = null;
  return null;
}

function getMeasurer(fontSize: number, fontFamily?: TextFontId, bold?: boolean) {
  const ctx = getMeasureContext();
  if (ctx) {
    ctx.font = `${bold ? 'bold ' : ''}${fontSize}px ${resolveFontFamilyCss(fontFamily)}`;
    return (s: string) => ctx.measureText(s).width;
  }
  return (s: string) => s.length * fontSize * 0.56;
}

export function wrapTextLines(
  text: string,
  maxWidth: number,
  fontSize: number,
  fontFamily?: TextFontId,
  bold?: boolean,
): string[] {
  const measure = getMeasurer(fontSize, fontFamily, bold);
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    out.push(...wrapTextParagraph(para, maxWidth, fontSize, measure));
  }
  return out.length > 0 ? out : [''];
}

/**
 * Computes non-clipping text box dimensions (and shrinks font size if needed
 * for very long worked solutions) so every line stays readable and inside the page.
 */
export function measureTextElementBounds(
  text: string,
  preferredFontSize: number,
  slideWidth: number,
  slideHeight: number,
  options?: { fontFamily?: TextFontId; bold?: boolean; minFontSize?: number },
): MeasuredTextBounds {
  const isMultiLine = text.includes('\n') || text.length > 50;
  const maxAllowedW = Math.max(400, slideWidth - 120);
  const maxAllowedH = Math.max(200, slideHeight - 120);
  const minFont = options?.minFontSize ?? 20;

  let fontSize = preferredFontSize;
  const baseWidth = isMultiLine ? Math.min(maxAllowedW, 980) : Math.min(maxAllowedW, 560);

  while (fontSize >= minFont) {
    const measure = getMeasurer(fontSize, options?.fontFamily, options?.bold);
    const lines: string[] = [];
    for (const para of text.split(/\r?\n/)) {
      lines.push(...wrapTextParagraph(para, baseWidth, fontSize, measure));
    }
    const maxLineW = Math.max(...lines.map((line) => measure(line)), 0);
    const width = Math.min(maxAllowedW, Math.max(360, Math.ceil(maxLineW + 32)));
    const height = Math.ceil(lines.length * fontSize * LINE_HEIGHT_MULTIPLIER + 24);

    if (height <= maxAllowedH || fontSize === minFont) {
      if (height > maxAllowedH && width < maxAllowedW) {
        const widerLines: string[] = [];
        for (const para of text.split(/\r?\n/)) {
          widerLines.push(...wrapTextParagraph(para, maxAllowedW - 32, fontSize, measure));
        }
        const widerH = Math.ceil(widerLines.length * fontSize * LINE_HEIGHT_MULTIPLIER + 24);
        return { width: maxAllowedW, height: widerH, fontSize };
      }
      return { width, height, fontSize };
    }
    fontSize = Math.max(minFont, fontSize - 2);
  }

  return { width: baseWidth, height: maxAllowedH, fontSize: minFont };
}
