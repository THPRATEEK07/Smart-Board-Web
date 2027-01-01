import {
  DEFAULT_SLIDE_HEIGHT,
  DEFAULT_SLIDE_WIDTH,
  type BoardElement,
  type BoardImageElement,
  type ShapeElement,
  type Slide,
  type TextElement,
} from '../core/model';
import { wrapTextParagraph } from '../features/text/measureTextBounds';
import { getReadableDefaultInk } from '../shared/tokens/contrast';
import { createId } from '../shared/utils/id';
import type {
  MakerSlide,
  ResolvedImageBlock,
  ResolvedRectBlock,
  ResolvedSlide,
  ResolvedTextBlock,
  SlideDeck,
} from './types';

export const SLIDE_MARGIN_X = 96;
export const SLIDE_CONTENT_WIDTH = DEFAULT_SLIDE_WIDTH - SLIDE_MARGIN_X * 2; // 1728
export const HEADLINE_BAR_HEIGHT = 156;
export const BODY_MIN_FONT = 26;
export const BODY_MAX_FONT = 44;
export const TABLE_MIN_FONT = 20;
export const TABLE_MAX_FONT = 30;
const LINE_HEIGHT = 1.35;

/** Approximate proportional glyph width so layout is deterministic across browser & Node/Vitest. */
function makeMeasurer(fontSize: number, bold = false): (s: string) => number {
  const factor = bold ? 0.6 : 0.56;
  return (s: string) => s.length * fontSize * factor;
}

function measureLines(text: string, maxWidth: number, fontSize: number, bold = false): string[] {
  const measure = makeMeasurer(fontSize, bold);
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    out.push(...wrapTextParagraph(para, maxWidth, fontSize, measure));
  }
  return out.length > 0 ? out : [''];
}

function heightForText(text: string, maxWidth: number, fontSize: number, bold = false): number {
  const lines = measureLines(text, maxWidth, fontSize, bold);
  return Math.ceil(lines.length * fontSize * LINE_HEIGHT);
}

/**
 * Splits prose strictly between sentences (falling back to word boundaries only
 * when a single sentence is longer than a full slide). Never splits inside a word.
 */
export function splitIntoSentences(text: string): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  const parts = normalized
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [normalized];
}

function splitChunkByWords(text: string, maxWidth: number, maxHeight: number, fontSize: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const chunks: string[] = [];
  let cur = '';
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (cur && heightForText(candidate, maxWidth, fontSize) > maxHeight) {
      chunks.push(cur);
      cur = word;
    } else {
      cur = candidate;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

function paginateTextChunks(
  units: string[],
  maxWidth: number,
  maxHeight: number,
  fontSize: number,
  joiner: string,
): string[] {
  const pages: string[] = [];
  let cur = '';
  for (const unit of units) {
    const candidate = cur ? `${cur}${joiner}${unit}` : unit;
    if (heightForText(candidate, maxWidth, fontSize) <= maxHeight) {
      cur = candidate;
      continue;
    }
    if (cur) {
      pages.push(cur);
      cur = '';
    }
    if (heightForText(unit, maxWidth, fontSize) <= maxHeight) {
      cur = unit;
    } else {
      // Single huge unit: split strictly at word boundaries.
      const subChunks = splitChunkByWords(unit, maxWidth, maxHeight, fontSize);
      if (subChunks.length > 0) {
        pages.push(...subChunks.slice(0, -1));
        cur = subChunks[subChunks.length - 1] ?? '';
      }
    }
  }
  if (cur) pages.push(cur);
  return pages.length > 0 ? pages : [''];
}

function headingWithContinuation(base: string, partIndex: number): string {
  const clean = base.trim() || 'Untitled slide';
  if (partIndex === 0) return clean;
  return clean.endsWith('(continued)') ? clean : `${clean} (continued)`;
}

function buildChrome(
  slide: MakerSlide,
  partIndex: number,
  isTitleLayout: boolean,
): { rects: ResolvedRectBlock[]; texts: ResolvedTextBlock[]; bodyTop: number; bodyBottom: number } {
  const rects: ResolvedRectBlock[] = [];
  const texts: ResolvedTextBlock[] = [];
  const bodyBottom = DEFAULT_SLIDE_HEIGHT - 64;

  if (isTitleLayout) {
    if (slide.headline.showBar) {
      rects.push({
        x: 0,
        y: 0,
        width: DEFAULT_SLIDE_WIDTH,
        height: 44,
        fillColor: slide.headline.barColor,
      });
    }
    return { rects, texts, bodyTop: 120, bodyBottom };
  }

  const headingText = headingWithContinuation(slide.headline.text, partIndex);
  if (slide.headline.showBar) {
    rects.push({
      x: 0,
      y: 0,
      width: DEFAULT_SLIDE_WIDTH,
      height: HEADLINE_BAR_HEIGHT,
      fillColor: slide.headline.barColor,
    });
    const barInk = getReadableDefaultInk(slide.headline.barColor);
    const hSize = headingText.length > 48 ? 44 : 56;
    texts.push({
      x: SLIDE_MARGIN_X,
      y: Math.round((HEADLINE_BAR_HEIGHT - hSize * LINE_HEIGHT) / 2),
      width: SLIDE_CONTENT_WIDTH,
      height: Math.ceil(hSize * LINE_HEIGHT + 8),
      text: headingText,
      fontSize: hSize,
      color: barInk,
      fontFamily: slide.design.fontFamily,
      bold: true,
      align: 'left',
    });
    return { rects, texts, bodyTop: HEADLINE_BAR_HEIGHT + 52, bodyBottom };
  }

  if (headingText) {
    const bgInk = getReadableDefaultInk(slide.design.backgroundColor);
    const hSize = headingText.length > 48 ? 48 : 60;
    texts.push({
      x: SLIDE_MARGIN_X,
      y: 56,
      width: SLIDE_CONTENT_WIDTH,
      height: Math.ceil(hSize * LINE_HEIGHT + 8),
      text: headingText,
      fontSize: hSize,
      color: bgInk,
      fontFamily: slide.design.fontFamily,
      bold: true,
      align: 'left',
    });
    return { rects, texts, bodyTop: 176, bodyBottom };
  }

  return { rects, texts, bodyTop: 72, bodyBottom };
}

function fitPoints(
  points: readonly string[],
  maxWidth: number,
  maxHeight: number,
): { fontSize: number; pages: string[][] } {
  const clean = points.map((p) => p.trim()).filter(Boolean);
  if (clean.length === 0) return { fontSize: BODY_MAX_FONT, pages: [[]] };

  // Match the exact blank line height inserted by '\n\n' between rendered points.
  const gapFor = (fs: number) => Math.ceil(fs * LINE_HEIGHT);
  // First try shrinking down to readable minimum so short lists stay on 1 slide.
  for (let fs = BODY_MAX_FONT; fs >= BODY_MIN_FONT; fs -= 2) {
    const gap = gapFor(fs);
    const totalH = clean.reduce(
      (sum, item, idx) =>
        sum + heightForText(`• ${item}`, maxWidth, fs) + (idx < clean.length - 1 ? gap : 0),
      0,
    );
    if (totalH <= maxHeight) {
      return { fontSize: fs, pages: [clean] };
    }
  }

  // Still overflows at minimum readable size: paginate cleanly between points!
  const fs = BODY_MIN_FONT;
  const itemGap = gapFor(fs);
  const pages: string[][] = [];
  let cur: string[] = [];
  let curH = 0;
  for (const point of clean) {
    const ph = heightForText(`• ${point}`, maxWidth, fs);
    const needed = cur.length > 0 ? itemGap + ph : ph;
    if (cur.length > 0 && curH + needed > maxHeight) {
      pages.push(cur);
      cur = [];
      curH = 0;
    }
    if (ph > maxHeight) {
      // Single giant point: split between sentences/words, never mid-word.
      const subParts = paginateTextChunks(splitIntoSentences(point), maxWidth, maxHeight, fs, ' ');
      for (const sp of subParts) {
        pages.push([sp]);
      }
      continue;
    }
    curH += cur.length > 0 ? itemGap + ph : ph;
    cur.push(point);
  }
  if (cur.length > 0) pages.push(cur);
  return { fontSize: fs, pages: pages.length > 0 ? pages : [[]] };
}

function resolveSingleSlide(slide: MakerSlide): ResolvedSlide[] {
  const bg = slide.design.backgroundColor;
  const ink = getReadableDefaultInk(bg);

  // 1. TITLE SLIDE
  if (slide.layout === 'title') {
    const chrome = buildChrome(slide, 0, true);
    const title = slide.headline.text.trim() || 'Lesson title';
    const sub = slide.titleSubtitle.trim();
    const titleFont = title.length > 36 ? 64 : 84;
    const titleH = heightForText(title, SLIDE_CONTENT_WIDTH - 120, titleFont, true);
    const subFont = sub.length > 80 ? 32 : 42;
    const subH = sub ? heightForText(sub, SLIDE_CONTENT_WIDTH - 240, subFont) : 0;
    const totalH = titleH + (sub ? 36 + subH : 0);
    const startY = Math.max(140, Math.round((DEFAULT_SLIDE_HEIGHT - totalH) / 2));

    chrome.texts.push({
      x: SLIDE_MARGIN_X + 60,
      y: startY,
      width: SLIDE_CONTENT_WIDTH - 120,
      height: titleH + 16,
      text: title,
      fontSize: titleFont,
      color: ink,
      fontFamily: slide.design.fontFamily,
      bold: true,
      align: 'center',
    });
    if (sub) {
      chrome.texts.push({
        x: SLIDE_MARGIN_X + 120,
        y: startY + titleH + 36,
        width: SLIDE_CONTENT_WIDTH - 240,
        height: subH + 16,
        text: sub,
        fontSize: subFont,
        color: ink,
        fontFamily: slide.design.fontFamily,
        align: 'center',
      });
    }
    return [
      {
        sourceSlideId: slide.id,
        continuationIndex: 0,
        totalParts: 1,
        backgroundColor: bg,
        rects: chrome.rects,
        texts: chrome.texts,
        images: [],
      },
    ];
  }

  // 2. POINTS (bullets or numbered)
  if (slide.layout === 'points') {
    const firstChrome = buildChrome(slide, 0, false);
    const maxH = firstChrome.bodyBottom - firstChrome.bodyTop;
    const fitted = fitPoints(slide.points, SLIDE_CONTENT_WIDTH, maxH);
    let runningNumber = 1;

    return fitted.pages.map((pagePoints, idx) => {
      const chrome = buildChrome(slide, idx, false);
      const formatted = pagePoints
        .map((pt) => {
          const prefix = slide.pointsStyle === 'numbers' ? `${runningNumber++}. ` : '• ';
          return `${prefix}${pt}`;
        })
        .join('\n\n');
      if (formatted) {
        chrome.texts.push({
          x: SLIDE_MARGIN_X,
          y: chrome.bodyTop,
          width: SLIDE_CONTENT_WIDTH,
          height: maxH,
          text: formatted,
          fontSize: fitted.fontSize,
          color: ink,
          fontFamily: slide.design.fontFamily,
          align: 'left',
        });
      }
      return {
        sourceSlideId: slide.id,
        continuationIndex: idx,
        totalParts: fitted.pages.length,
        backgroundColor: bg,
        rects: chrome.rects,
        texts: chrome.texts,
        images: [],
      };
    });
  }

  // 3. PARAGRAPH
  if (slide.layout === 'paragraph') {
    const firstChrome = buildChrome(slide, 0, false);
    const maxH = firstChrome.bodyBottom - firstChrome.bodyTop;
    const content = slide.paragraph.trim();
    if (!content) {
      return [
        {
          sourceSlideId: slide.id,
          continuationIndex: 0,
          totalParts: 1,
          backgroundColor: bg,
          rects: firstChrome.rects,
          texts: firstChrome.texts,
          images: [],
        },
      ];
    }

    let fontSize = BODY_MAX_FONT;
    let fitted = false;
    for (let fs = BODY_MAX_FONT; fs >= BODY_MIN_FONT; fs -= 2) {
      if (heightForText(content, SLIDE_CONTENT_WIDTH, fs) <= maxH) {
        fontSize = fs;
        fitted = true;
        break;
      }
    }
    const pages = fitted
      ? [content]
      : paginateTextChunks(splitIntoSentences(content), SLIDE_CONTENT_WIDTH, maxH, BODY_MIN_FONT, ' ');
    if (!fitted) fontSize = BODY_MIN_FONT;

    return pages.map((pageText, idx) => {
      const chrome = buildChrome(slide, idx, false);
      chrome.texts.push({
        x: SLIDE_MARGIN_X,
        y: chrome.bodyTop,
        width: SLIDE_CONTENT_WIDTH,
        height: maxH,
        text: pageText,
        fontSize,
        color: ink,
        fontFamily: slide.design.fontFamily,
        align: 'left',
      });
      return {
        sourceSlideId: slide.id,
        continuationIndex: idx,
        totalParts: pages.length,
        backgroundColor: bg,
        rects: chrome.rects,
        texts: chrome.texts,
        images: [],
      };
    });
  }

  // 4. TWO COLUMNS
  if (slide.layout === 'two-columns') {
    const firstChrome = buildChrome(slide, 0, false);
    const gap = 80;
    const colW = Math.floor((SLIDE_CONTENT_WIDTH - gap) / 2);
    const colHeaderH = 68;
    const maxBodyH = firstChrome.bodyBottom - firstChrome.bodyTop - colHeaderH;

    let fs = BODY_MAX_FONT;
    let leftPages = [slide.colLeftBody.trim()];
    let rightPages = [slide.colRightBody.trim()];
    let fits = false;
    for (let tryFs = BODY_MAX_FONT; tryFs >= BODY_MIN_FONT; tryFs -= 2) {
      if (
        heightForText(leftPages[0] ?? '', colW, tryFs) <= maxBodyH &&
        heightForText(rightPages[0] ?? '', colW, tryFs) <= maxBodyH
      ) {
        fs = tryFs;
        fits = true;
        break;
      }
    }
    if (!fits) {
      fs = BODY_MIN_FONT;
      leftPages = paginateTextChunks(splitIntoSentences(slide.colLeftBody), colW, maxBodyH, fs, ' ');
      rightPages = paginateTextChunks(splitIntoSentences(slide.colRightBody), colW, maxBodyH, fs, ' ');
    }
    const totalParts = Math.max(1, leftPages.length, rightPages.length);

    return Array.from({ length: totalParts }, (_, idx) => {
      const chrome = buildChrome(slide, idx, false);
      const lx = SLIDE_MARGIN_X;
      const rx = SLIDE_MARGIN_X + colW + gap;
      if (slide.colLeftHeading.trim()) {
        chrome.texts.push({
          x: lx,
          y: chrome.bodyTop,
          width: colW,
          height: colHeaderH,
          text: slide.colLeftHeading.trim(),
          fontSize: 40,
          color: ink,
          fontFamily: slide.design.fontFamily,
          bold: true,
        });
      }
      if (slide.colRightHeading.trim()) {
        chrome.texts.push({
          x: rx,
          y: chrome.bodyTop,
          width: colW,
          height: colHeaderH,
          text: slide.colRightHeading.trim(),
          fontSize: 40,
          color: ink,
          fontFamily: slide.design.fontFamily,
          bold: true,
        });
      }
      if (leftPages[idx]) {
        chrome.texts.push({
          x: lx,
          y: chrome.bodyTop + colHeaderH,
          width: colW,
          height: maxBodyH,
          text: leftPages[idx],
          fontSize: fs,
          color: ink,
          fontFamily: slide.design.fontFamily,
        });
      }
      if (rightPages[idx]) {
        chrome.texts.push({
          x: rx,
          y: chrome.bodyTop + colHeaderH,
          width: colW,
          height: maxBodyH,
          text: rightPages[idx],
          fontSize: fs,
          color: ink,
          fontFamily: slide.design.fontFamily,
        });
      }
      return {
        sourceSlideId: slide.id,
        continuationIndex: idx,
        totalParts,
        backgroundColor: bg,
        rects: chrome.rects,
        texts: chrome.texts,
        images: [],
      };
    });
  }

  // 5. IMAGE WITH TEXT
  if (slide.layout === 'image-text') {
    const firstChrome = buildChrome(slide, 0, false);
    const gap = 72;
    const maxH = firstChrome.bodyBottom - firstChrome.bodyTop;
    const hasImg = Boolean(slide.image);
    const imgColW = hasImg ? Math.floor((SLIDE_CONTENT_WIDTH - gap) * 0.48) : 0;
    const textColW = hasImg ? SLIDE_CONTENT_WIDTH - gap - imgColW : SLIDE_CONTENT_WIDTH;
    const content = slide.imageText.trim();

    let fs = BODY_MAX_FONT;
    let fitted = false;
    for (let tryFs = BODY_MAX_FONT; tryFs >= BODY_MIN_FONT; tryFs -= 2) {
      if (heightForText(content, textColW, tryFs) <= maxH) {
        fs = tryFs;
        fitted = true;
        break;
      }
    }
    const pages = fitted
      ? [content]
      : paginateTextChunks(splitIntoSentences(content), textColW, maxH, BODY_MIN_FONT, ' ');
    if (!fitted) fs = BODY_MIN_FONT;

    return pages.map((pageText, idx) => {
      const chrome = buildChrome(slide, idx, false);
      const images: ResolvedImageBlock[] = [];
      const textX =
        hasImg && slide.imageSide === 'left'
          ? SLIDE_MARGIN_X + imgColW + gap
          : SLIDE_MARGIN_X;

      if (slide.image) {
        const aspect = slide.image.width / Math.max(1, slide.image.height);
        let iw = imgColW;
        let ih = iw / aspect;
        if (ih > maxH) {
          ih = maxH;
          iw = ih * aspect;
        }
        const imgX =
          slide.imageSide === 'left'
            ? SLIDE_MARGIN_X + (imgColW - iw) / 2
            : SLIDE_MARGIN_X + textColW + gap + (imgColW - iw) / 2;
        const imgY = chrome.bodyTop + (maxH - ih) / 2;
        images.push({
          x: Math.round(imgX),
          y: Math.round(imgY),
          width: Math.round(iw),
          height: Math.round(ih),
          assetId: slide.image.assetId,
          alt: slide.image.alt,
        });
      }

      if (pageText) {
        chrome.texts.push({
          x: textX,
          y: chrome.bodyTop,
          width: textColW,
          height: maxH,
          text: pageText,
          fontSize: fs,
          color: ink,
          fontFamily: slide.design.fontFamily,
        });
      }

      return {
        sourceSlideId: slide.id,
        continuationIndex: idx,
        totalParts: pages.length,
        backgroundColor: bg,
        rects: chrome.rects,
        texts: chrome.texts,
        images,
      };
    });
  }

  // 6. TABLE (splits cleanly between data rows, repeating header row on continuation slides!)
  const firstChrome = buildChrome(slide, 0, false);
  const maxH = firstChrome.bodyBottom - firstChrome.bodyTop;
  const rawRows = slide.table.rows;
  const colCount = Math.max(1, ...rawRows.map((r) => r.length));
  const colW = Math.floor(SLIDE_CONTENT_WIDTH / colCount);
  const headerRow = slide.table.hasHeader && rawRows.length > 0 ? rawRows[0] : null;
  const dataRows = headerRow ? rawRows.slice(1) : rawRows;

  const rowHeightFor = (row: readonly string[], fs: number) => {
    const innerW = Math.max(60, colW - 28);
    const maxCellH = Math.max(...row.map((cell) => heightForText(cell, innerW, fs, true)), fs * LINE_HEIGHT);
    return Math.ceil(maxCellH + 28);
  };

  let fs = TABLE_MAX_FONT;
  let fitsSingle = false;
  for (let tryFs = TABLE_MAX_FONT; tryFs >= TABLE_MIN_FONT; tryFs -= 2) {
    const totalH =
      (headerRow ? rowHeightFor(headerRow, tryFs) : 0) +
      dataRows.reduce((s, r) => s + rowHeightFor(r, tryFs), 0);
    if (totalH <= maxH) {
      fs = tryFs;
      fitsSingle = true;
      break;
    }
  }
  if (!fitsSingle) fs = TABLE_MIN_FONT;

  const headerH = headerRow ? rowHeightFor(headerRow, fs) : 0;
  const rowPages: string[][][] = [];
  let curRows: string[][] = [];
  let curH = headerH;
  for (const row of dataRows) {
    const rh = rowHeightFor(row, fs);
    if (curRows.length > 0 && curH + rh > maxH) {
      rowPages.push(curRows);
      curRows = [];
      curH = headerH;
    }
    curRows.push(row);
    curH += rh;
  }
  if (curRows.length > 0 || rowPages.length === 0) rowPages.push(curRows);

  const headerFill = slide.headline.showBar ? slide.headline.barColor : slide.design.accentColor;
  const headerInk = getReadableDefaultInk(headerFill);
  const cellBorder = ink === '#FFFFFF' ? 'rgba(255,255,255,0.35)' : '#CBD5E1';
  const bodyFill = ink === '#FFFFFF' ? 'rgba(255,255,255,0.06)' : '#FFFFFF';
  const altFill = ink === '#FFFFFF' ? 'rgba(255,255,255,0.12)' : '#F8FAFC';

  return rowPages.map((pageDataRows, idx) => {
    const chrome = buildChrome(slide, idx, false);
    const allRows = headerRow ? [headerRow, ...pageDataRows] : pageDataRows;
    let y = chrome.bodyTop;

    allRows.forEach((row, rIdx) => {
      const isHeader = Boolean(headerRow && rIdx === 0);
      const rh = rowHeightFor(row, fs);
      for (let c = 0; c < colCount; c += 1) {
        const cx = SLIDE_MARGIN_X + c * colW;
        chrome.rects.push({
          x: cx,
          y,
          width: colW,
          height: rh,
          fillColor: isHeader ? headerFill : rIdx % 2 === 0 ? altFill : bodyFill,
          strokeColor: isHeader ? headerFill : cellBorder,
          strokeWidth: 2,
        });
        const cellText = row[c] ?? '';
        if (cellText.trim()) {
          chrome.texts.push({
            x: cx + 14,
            y: y + 14,
            width: Math.max(40, colW - 28),
            height: Math.max(30, rh - 20),
            text: cellText,
            fontSize: fs,
            color: isHeader ? headerInk : ink,
            fontFamily: slide.design.fontFamily,
            bold: isHeader,
            align: 'left',
          });
        }
      }
      y += rh;
    });

    return {
      sourceSlideId: slide.id,
      continuationIndex: idx,
      totalParts: rowPages.length,
      backgroundColor: bg,
      rects: chrome.rects,
      texts: chrome.texts,
      images: [],
    };
  });
}

export function resolveDeckSlides(deck: SlideDeck): ResolvedSlide[] {
  const out: ResolvedSlide[] = [];
  for (const slide of deck.slides) {
    out.push(...resolveSingleSlide(slide));
  }
  return out;
}

/**
 * Converts resolved slides into editable SKETORA Smartboard `Slide[]`
 * (real shapes, text elements, and images stored in IndexedDB).
 */
export function convertResolvedSlidesToSmartboard(
  resolved: readonly ResolvedSlide[],
): Slide[] {
  return resolved.map((rs) => {
    const elements: BoardElement[] = [];

    for (const r of rs.rects) {
      const shape: ShapeElement = {
        id: createId(),
        type: 'shape',
        shape: 'rectangle',
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        color: r.strokeColor && /^#[0-9a-fA-F]{6}$/.test(r.strokeColor) ? r.strokeColor : r.fillColor,
        strokeWidth: r.strokeWidth ?? 2,
        fillColor: r.fillColor,
        fillOpacity: 1,
      };
      elements.push(shape);
    }

    for (const img of rs.images) {
      const imgEl: BoardImageElement = {
        id: createId(),
        type: 'image',
        assetId: img.assetId,
        x: img.x,
        y: img.y,
        width: img.width,
        height: img.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        alt: img.alt,
      };
      elements.push(imgEl);
    }

    for (const t of rs.texts) {
      const txtEl: TextElement = {
        id: createId(),
        type: 'text',
        x: t.x,
        y: t.y,
        width: t.width,
        height: t.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        text: t.text,
        fontSize: t.fontSize,
        color: t.color,
        fontFamily: t.fontFamily,
        bold: t.bold,
        align: t.align ?? 'left',
      };
      elements.push(txtEl);
    }

    return {
      id: createId(),
      width: DEFAULT_SLIDE_WIDTH,
      height: DEFAULT_SLIDE_HEIGHT,
      background: {
        type: 'solid',
        color: rs.backgroundColor,
      },
      elements,
    };
  });
}
