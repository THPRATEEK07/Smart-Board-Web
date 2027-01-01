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
  LogoCorner,
  MakerSlide,
  MakerTextStyle,
  ResolvedImageBlock,
  ResolvedRectBlock,
  ResolvedShapeBlock,
  ResolvedSlide,
  ResolvedTextBlock,
  SlideDeck,
  SlideLogoConfig,
  SlideTextStyles,
} from './types';

export const SLIDE_MARGIN_X = 96;
export const SLIDE_CONTENT_WIDTH = DEFAULT_SLIDE_WIDTH - SLIDE_MARGIN_X * 2; // 1728
export const HEADLINE_BAR_MIN_HEIGHT = 148;
export const BODY_MIN_FONT = 26;
export const BODY_MAX_FONT = 44;
export const TABLE_MIN_FONT = 20;
export const TABLE_MAX_FONT = 30;
const LINE_HEIGHT = 1.35;

export const DEFAULT_TEXT_STYLES: SlideTextStyles = {
  heading: { autoSize: true },
  subHeading: { autoSize: true },
  content: { autoSize: true },
};

export function getSlideTextStyles(slide: MakerSlide): SlideTextStyles {
  return {
    heading: { autoSize: true, ...slide.textStyles?.heading },
    subHeading: { autoSize: true, ...slide.textStyles?.subHeading },
    content: { autoSize: true, ...slide.textStyles?.content },
  };
}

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
 * Splits prose strictly between sentences (including Hindi `।`).
 * Falls back to word boundaries only when a single sentence exceeds a full slide.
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

function splitChunkByWords(text: string, maxWidth: number, maxHeight: number, fontSize: number, bold = false): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const chunks: string[] = [];
  let cur = '';
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (cur && heightForText(candidate, maxWidth, fontSize, bold) > maxHeight) {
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
  bold = false,
): string[] {
  const pages: string[] = [];
  let cur = '';
  for (const unit of units) {
    const candidate = cur ? `${cur}${joiner}${unit}` : unit;
    if (heightForText(candidate, maxWidth, fontSize, bold) <= maxHeight) {
      cur = candidate;
      continue;
    }
    if (cur) {
      pages.push(cur);
      cur = '';
    }
    if (heightForText(unit, maxWidth, fontSize, bold) <= maxHeight) {
      cur = unit;
    } else {
      const subChunks = splitChunkByWords(unit, maxWidth, maxHeight, fontSize, bold);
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

function resolveStyleColor(style: MakerTextStyle, fallbackBg: string): string {
  // Respect teacher's chosen colour if explicitly set; otherwise pick WCAG-readable ink.
  if (style.color && /^#[0-9a-fA-F]{6}$/.test(style.color)) {
    return style.color;
  }
  return getReadableDefaultInk(fallbackBg);
}

function computeLogoRect(logo: SlideLogoConfig): ResolvedImageBlock {
  const maxW = 190;
  const maxH = 88;
  const aspect = logo.width / Math.max(1, logo.height);
  let w = maxW;
  let h = w / aspect;
  if (h > maxH) {
    h = maxH;
    w = h * aspect;
  }
  const marginX = 48;
  const marginY = 28;
  const corner: LogoCorner = logo.corner;
  const x = corner.endsWith('right') ? DEFAULT_SLIDE_WIDTH - w - marginX : marginX;
  const y = corner.startsWith('bottom') ? DEFAULT_SLIDE_HEIGHT - h - marginY : marginY;
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(w),
    height: Math.round(h),
    assetId: logo.assetId,
    alt: 'Logo',
  };
}

function buildChrome(
  slide: MakerSlide,
  partIndex: number,
  isTitleLayout: boolean,
): {
  rects: ResolvedRectBlock[];
  shapes: ResolvedShapeBlock[];
  texts: ResolvedTextBlock[];
  images: ResolvedImageBlock[];
  bodyTop: number;
  bodyBottom: number;
} {
  const rects: ResolvedRectBlock[] = [];
  const shapes: ResolvedShapeBlock[] = [];
  const texts: ResolvedTextBlock[] = [];
  const images: ResolvedImageBlock[] = [];

  const styles = getSlideTextStyles(slide);
  const logo = slide.extras?.logo ?? null;
  const hasFooter = Boolean(slide.extras?.showPageNumbers || slide.extras?.footerText.trim());
  const bottomLogo = logo && logo.corner.startsWith('bottom');
  const bodyBottom =
    DEFAULT_SLIDE_HEIGHT - (hasFooter || bottomLogo ? 124 : 64);

  let logoBlock: ResolvedImageBlock | null = null;
  if (logo) {
    logoBlock = computeLogoRect(logo);
    images.push(logoBlock);
  }

  // Reserve side space for a top logo so headings never overlap it!
  const topLogoLeftPad =
    logoBlock && logo?.corner === 'top-left' ? logoBlock.width + 72 : SLIDE_MARGIN_X;
  const topLogoRightPad =
    logoBlock && logo?.corner === 'top-right' ? logoBlock.width + 72 : SLIDE_MARGIN_X;
  const headingW = Math.max(480, DEFAULT_SLIDE_WIDTH - topLogoLeftPad - topLogoRightPad);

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
    return { rects, shapes, texts, images, bodyTop: 120, bodyBottom };
  }

  const headingText = headingWithContinuation(slide.headline.text, partIndex);
  const subText = (slide.headline.subHeading ?? '').trim();
  const hBold = styles.heading.bold ?? true;
  const hDefaultSize = headingText.length > 52 ? 42 : 54;
  const hFontSize =
    !styles.heading.autoSize && styles.heading.fontSize
      ? styles.heading.fontSize
      : styles.heading.fontSize ?? hDefaultSize;
  const hTextHeight = heightForText(headingText, headingW, hFontSize, hBold);

  let cursorY: number;

  if (slide.headline.showBar) {
    const barH = Math.max(HEADLINE_BAR_MIN_HEIGHT, hTextHeight + 56);
    rects.push({
      x: 0,
      y: 0,
      width: DEFAULT_SLIDE_WIDTH,
      height: barH,
      fillColor: slide.headline.barColor,
    });
    texts.push({
      x: topLogoLeftPad,
      y: Math.round((barH - hTextHeight) / 2),
      width: headingW,
      height: hTextHeight + 12,
      text: headingText,
      fontSize: hFontSize,
      color: resolveStyleColor(styles.heading, slide.headline.barColor),
      fontFamily: styles.heading.fontFamily ?? slide.design.fontFamily,
      bold: hBold,
      italic: styles.heading.italic,
      underline: styles.heading.underline,
      align: styles.heading.align ?? 'left',
    });
    cursorY = barH + 34;
  } else {
    texts.push({
      x: topLogoLeftPad,
      y: 52,
      width: headingW,
      height: hTextHeight + 12,
      text: headingText,
      fontSize: hFontSize,
      color: resolveStyleColor(styles.heading, slide.design.backgroundColor),
      fontFamily: styles.heading.fontFamily ?? slide.design.fontFamily,
      bold: hBold,
      italic: styles.heading.italic,
      underline: styles.heading.underline,
      align: styles.heading.align ?? 'left',
    });
    cursorY = 52 + hTextHeight + 22;
  }

  // Optional wrapping sub-heading (kept on "(continued)" slides too!)
  if (subText) {
    const shBold = styles.subHeading.bold ?? false;
    const shFontSize =
      !styles.subHeading.autoSize && styles.subHeading.fontSize
        ? styles.subHeading.fontSize
        : styles.subHeading.fontSize ?? 32;
    const shHeight = heightForText(subText, SLIDE_CONTENT_WIDTH, shFontSize, shBold);
    texts.push({
      x: SLIDE_MARGIN_X,
      y: cursorY,
      width: SLIDE_CONTENT_WIDTH,
      height: shHeight + 8,
      text: subText,
      fontSize: shFontSize,
      color: resolveStyleColor(styles.subHeading, slide.design.backgroundColor),
      fontFamily: styles.subHeading.fontFamily ?? slide.design.fontFamily,
      bold: shBold,
      italic: styles.subHeading.italic,
      underline: styles.subHeading.underline,
      align: styles.subHeading.align ?? 'left',
    });
    cursorY += shHeight + 30;
  } else {
    cursorY += 16;
  }

  return { rects, shapes, texts, images, bodyTop: cursorY, bodyBottom };
}

function fitPoints(
  points: readonly string[],
  maxWidth: number,
  maxHeight: number,
  contentStyle: MakerTextStyle,
): { fontSize: number; pages: string[][] } {
  const clean = points.map((p) => p.trim()).filter(Boolean);
  if (clean.length === 0) return { fontSize: contentStyle.fontSize ?? BODY_MAX_FONT, pages: [[]] };

  const bold = Boolean(contentStyle.bold);
  const gapFor = (fs: number) => Math.ceil(fs * LINE_HEIGHT);

  const paginateAt = (fs: number): string[][] => {
    const itemGap = gapFor(fs);
    const pages: string[][] = [];
    let cur: string[] = [];
    let curH = 0;
    for (const point of clean) {
      const ph = heightForText(`• ${point}`, maxWidth, fs, bold);
      const needed = cur.length > 0 ? itemGap + ph : ph;
      if (cur.length > 0 && curH + needed > maxHeight) {
        pages.push(cur);
        cur = [];
        curH = 0;
      }
      if (ph > maxHeight) {
        const subParts = paginateTextChunks(
          splitIntoSentences(point),
          maxWidth,
          maxHeight,
          fs,
          ' ',
          bold,
        );
        for (const sp of subParts) pages.push([sp]);
        continue;
      }
      curH += cur.length > 0 ? itemGap + ph : ph;
      cur.push(point);
    }
    if (cur.length > 0) pages.push(cur);
    return pages.length > 0 ? pages : [[]];
  };

  // Fixed size mode: NEVER silently shrink — split onto continuation slides instead!
  if (!contentStyle.autoSize && contentStyle.fontSize) {
    const fixed = Math.max(12, Math.min(200, Math.round(contentStyle.fontSize)));
    return { fontSize: fixed, pages: paginateAt(fixed) };
  }

  // Auto size mode: shrink down to readable minimum before splitting.
  for (let fs = BODY_MAX_FONT; fs >= BODY_MIN_FONT; fs -= 2) {
    const gap = gapFor(fs);
    const totalH = clean.reduce(
      (sum, item, idx) =>
        sum + heightForText(`• ${item}`, maxWidth, fs, bold) + (idx < clean.length - 1 ? gap : 0),
      0,
    );
    if (totalH <= maxHeight) {
      return { fontSize: fs, pages: [clean] };
    }
  }

  return { fontSize: BODY_MIN_FONT, pages: paginateAt(BODY_MIN_FONT) };
}

function fitProse(
  text: string,
  maxWidth: number,
  maxHeight: number,
  contentStyle: MakerTextStyle,
): { fontSize: number; pages: string[] } {
  const content = text.trim();
  if (!content) return { fontSize: contentStyle.fontSize ?? BODY_MAX_FONT, pages: [] };
  const bold = Boolean(contentStyle.bold);

  if (!contentStyle.autoSize && contentStyle.fontSize) {
    const fixed = Math.max(12, Math.min(200, Math.round(contentStyle.fontSize)));
    const pages =
      heightForText(content, maxWidth, fixed, bold) <= maxHeight
        ? [content]
        : paginateTextChunks(splitIntoSentences(content), maxWidth, maxHeight, fixed, ' ', bold);
    return { fontSize: fixed, pages };
  }

  for (let fs = BODY_MAX_FONT; fs >= BODY_MIN_FONT; fs -= 2) {
    if (heightForText(content, maxWidth, fs, bold) <= maxHeight) {
      return { fontSize: fs, pages: [content] };
    }
  }
  return {
    fontSize: BODY_MIN_FONT,
    pages: paginateTextChunks(splitIntoSentences(content), maxWidth, maxHeight, BODY_MIN_FONT, ' ', bold),
  };
}

function resolveExtrasItems(slide: MakerSlide, bodyTop: number, bodyBottom: number): {
  extraImages: ResolvedImageBlock[];
  extraShapes: ResolvedShapeBlock[];
  extraTexts: ResolvedTextBlock[];
  reservedRightW: number;
} {
  const items = slide.extras?.items ?? [];
  const extraImages: ResolvedImageBlock[] = [];
  const extraShapes: ResolvedShapeBlock[] = [];
  const extraTexts: ResolvedTextBlock[] = [];
  if (items.length === 0) {
    return { extraImages, extraShapes, extraTexts, reservedRightW: 0 };
  }

  const slotW = 500;
  const maxTotalH = Math.max(200, bodyBottom - bodyTop);
  const gap = 24;
  const slotX = DEFAULT_SLIDE_WIDTH - SLIDE_MARGIN_X - slotW;
  let y = bodyTop;

  for (const item of items) {
    const availH = Math.max(120, Math.min(360, Math.floor((maxTotalH - gap * (items.length - 1)) / items.length)));
    if (item.kind === 'image' && item.assetId) {
      const cropW = item.crop ? Math.max(0.01, item.crop.width) : 1;
      const cropH = item.crop ? Math.max(0.01, item.crop.height) : 1;
      const aspect = (item.width * cropW) / Math.max(1, item.height * cropH);
      let w = slotW;
      let h = w / aspect;
      if (h > availH) {
        h = availH;
        w = h * aspect;
      }
      extraImages.push({
        x: Math.round(slotX + (slotW - w) / 2),
        y: Math.round(y),
        width: Math.round(w),
        height: Math.round(h),
        assetId: item.assetId,
        alt: item.alt ?? 'Extra image',
        crop: item.crop,
      });
      y += h + gap;
    } else if (item.kind === 'shape' && item.shape) {
      const size = Math.min(slotW - 40, availH);
      extraShapes.push({
        x: Math.round(slotX + (slotW - size) / 2),
        y: Math.round(y),
        width: Math.round(size),
        height: Math.round(size),
        shape: item.shape,
        color: item.color ?? getReadableDefaultInk(slide.design.backgroundColor),
        strokeWidth: 8,
      });
      y += size + gap;
    } else if (item.kind === 'text' && item.text) {
      const fs = 28;
      const th = heightForText(item.text, slotW, fs, false);
      extraTexts.push({
        x: slotX,
        y: Math.round(y),
        width: slotW,
        height: Math.max(80, Math.min(availH, th + 16)),
        text: item.text,
        fontSize: fs,
        color: getReadableDefaultInk(slide.design.backgroundColor),
        fontFamily: slide.design.fontFamily,
        align: 'left',
      });
      y += Math.min(availH, th + 16) + gap;
    }
  }

  return { extraImages, extraShapes, extraTexts, reservedRightW: slotW + 56 };
}

function resolveSingleSlide(slide: MakerSlide): ResolvedSlide[] {
  const bg = slide.design.backgroundColor;
  const styles = getSlideTextStyles(slide);
  const cFont = styles.content.fontFamily ?? slide.design.fontFamily;
  const cColor = resolveStyleColor(styles.content, bg);
  const cBold = Boolean(styles.content.bold);
  const cItalic = Boolean(styles.content.italic);
  const cUnderline = Boolean(styles.content.underline);
  const cAlign = styles.content.align ?? 'left';

  const makeDraft = (
    partIndex: number,
    totalParts: number,
    chrome: ReturnType<typeof buildChrome>,
  ): ResolvedSlide => ({
    sourceSlideId: slide.id,
    continuationIndex: partIndex,
    totalParts,
    pageNumber: 1,
    totalDeckPages: 1,
    backgroundColor: bg,
    rects: chrome.rects,
    shapes: chrome.shapes,
    texts: chrome.texts,
    images: chrome.images,
  });

  // 1. TITLE SLIDE
  if (slide.layout === 'title') {
    const chrome = buildChrome(slide, 0, true);
    const title = slide.headline.text.trim() || 'Lesson title';
    const sub = (slide.headline.subHeading || slide.titleSubtitle).trim();
    const hBold = styles.heading.bold ?? true;
    const titleFont =
      !styles.heading.autoSize && styles.heading.fontSize
        ? styles.heading.fontSize
        : title.length > 36
          ? 64
          : 84;
    const titleH = heightForText(title, SLIDE_CONTENT_WIDTH - 120, titleFont, hBold);
    const subFont =
      !styles.subHeading.autoSize && styles.subHeading.fontSize
        ? styles.subHeading.fontSize
        : sub.length > 80
          ? 32
          : 42;
    const subH = sub
      ? heightForText(sub, SLIDE_CONTENT_WIDTH - 240, subFont, Boolean(styles.subHeading.bold))
      : 0;
    const totalH = titleH + (sub ? 36 + subH : 0);
    const startY = Math.max(140, Math.round((DEFAULT_SLIDE_HEIGHT - totalH) / 2));

    chrome.texts.push({
      x: SLIDE_MARGIN_X + 60,
      y: startY,
      width: SLIDE_CONTENT_WIDTH - 120,
      height: titleH + 16,
      text: title,
      fontSize: titleFont,
      color: resolveStyleColor(styles.heading, bg),
      fontFamily: styles.heading.fontFamily ?? slide.design.fontFamily,
      bold: hBold,
      italic: styles.heading.italic,
      underline: styles.heading.underline,
      align: styles.heading.align ?? 'center',
    });
    if (sub) {
      chrome.texts.push({
        x: SLIDE_MARGIN_X + 120,
        y: startY + titleH + 36,
        width: SLIDE_CONTENT_WIDTH - 240,
        height: subH + 16,
        text: sub,
        fontSize: subFont,
        color: resolveStyleColor(styles.subHeading, bg),
        fontFamily: styles.subHeading.fontFamily ?? slide.design.fontFamily,
        bold: styles.subHeading.bold,
        italic: styles.subHeading.italic,
        underline: styles.subHeading.underline,
        align: styles.subHeading.align ?? 'center',
      });
    }
    const extras = resolveExtrasItems(slide, chrome.bodyTop, chrome.bodyBottom);
    chrome.images.push(...extras.extraImages);
    chrome.shapes.push(...extras.extraShapes);
    chrome.texts.push(...extras.extraTexts);
    return [makeDraft(0, 1, chrome)];
  }

  const firstChrome = buildChrome(slide, 0, false);
  const extras = resolveExtrasItems(slide, firstChrome.bodyTop, firstChrome.bodyBottom);
  const contentW = Math.max(480, SLIDE_CONTENT_WIDTH - extras.reservedRightW);

  const attachExtras = (chrome: ReturnType<typeof buildChrome>) => {
    chrome.images.push(...extras.extraImages);
    chrome.shapes.push(...extras.extraShapes);
    chrome.texts.push(...extras.extraTexts);
  };

  // 2. POINTS (bullets or numbered)
  if (slide.layout === 'points') {
    const maxH = Math.max(120, firstChrome.bodyBottom - firstChrome.bodyTop);
    const fitted = fitPoints(slide.points, contentW, maxH, styles.content);
    let runningNumber = 1;

    return fitted.pages.map((pagePoints, idx) => {
      const chrome = buildChrome(slide, idx, false);
      if (idx === 0) attachExtras(chrome);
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
          width: idx === 0 ? contentW : SLIDE_CONTENT_WIDTH,
          height: maxH,
          text: formatted,
          fontSize: fitted.fontSize,
          color: cColor,
          fontFamily: cFont,
          bold: cBold,
          italic: cItalic,
          underline: cUnderline,
          align: cAlign,
        });
      }
      return makeDraft(idx, fitted.pages.length, chrome);
    });
  }

  // 3. PARAGRAPH
  if (slide.layout === 'paragraph') {
    const maxH = Math.max(120, firstChrome.bodyBottom - firstChrome.bodyTop);
    const fitted = fitProse(slide.paragraph, contentW, maxH, styles.content);
    if (fitted.pages.length === 0) {
      attachExtras(firstChrome);
      return [makeDraft(0, 1, firstChrome)];
    }

    return fitted.pages.map((pageText, idx) => {
      const chrome = buildChrome(slide, idx, false);
      if (idx === 0) attachExtras(chrome);
      chrome.texts.push({
        x: SLIDE_MARGIN_X,
        y: chrome.bodyTop,
        width: idx === 0 ? contentW : SLIDE_CONTENT_WIDTH,
        height: maxH,
        text: pageText,
        fontSize: fitted.fontSize,
        color: cColor,
        fontFamily: cFont,
        bold: cBold,
        italic: cItalic,
        underline: cUnderline,
        align: cAlign,
      });
      return makeDraft(idx, fitted.pages.length, chrome);
    });
  }

  // 4. TWO COLUMNS
  if (slide.layout === 'two-columns') {
    const gap = 80;
    const colW = Math.floor((contentW - gap) / 2);
    const colHeaderH = 68;
    const maxBodyH = Math.max(120, firstChrome.bodyBottom - firstChrome.bodyTop - colHeaderH);
    const leftFit = fitProse(slide.colLeftBody, colW, maxBodyH, styles.content);
    const rightFit = fitProse(slide.colRightBody, colW, maxBodyH, styles.content);
    const fs = Math.min(leftFit.fontSize, rightFit.fontSize);
    const totalParts = Math.max(1, leftFit.pages.length, rightFit.pages.length);

    return Array.from({ length: totalParts }, (_, idx) => {
      const chrome = buildChrome(slide, idx, false);
      if (idx === 0) attachExtras(chrome);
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
          color: cColor,
          fontFamily: cFont,
          bold: true,
          align: cAlign,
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
          color: cColor,
          fontFamily: cFont,
          bold: true,
          align: cAlign,
        });
      }
      if (leftFit.pages[idx]) {
        chrome.texts.push({
          x: lx,
          y: chrome.bodyTop + colHeaderH,
          width: colW,
          height: maxBodyH,
          text: leftFit.pages[idx],
          fontSize: fs,
          color: cColor,
          fontFamily: cFont,
          bold: cBold,
          italic: cItalic,
          underline: cUnderline,
          align: cAlign,
        });
      }
      if (rightFit.pages[idx]) {
        chrome.texts.push({
          x: rx,
          y: chrome.bodyTop + colHeaderH,
          width: colW,
          height: maxBodyH,
          text: rightFit.pages[idx],
          fontSize: fs,
          color: cColor,
          fontFamily: cFont,
          bold: cBold,
          italic: cItalic,
          underline: cUnderline,
          align: cAlign,
        });
      }
      return makeDraft(idx, totalParts, chrome);
    });
  }

  // 5. IMAGE WITH TEXT
  if (slide.layout === 'image-text') {
    const gap = 72;
    const maxH = Math.max(120, firstChrome.bodyBottom - firstChrome.bodyTop);
    const hasImg = Boolean(slide.image);
    const imgColW = hasImg ? Math.floor((contentW - gap) * 0.48) : 0;
    const textColW = hasImg ? contentW - gap - imgColW : contentW;
    const fitted = fitProse(slide.imageText, textColW, maxH, styles.content);
    const pages = fitted.pages.length > 0 ? fitted.pages : [''];

    return pages.map((pageText, idx) => {
      const chrome = buildChrome(slide, idx, false);
      if (idx === 0) attachExtras(chrome);
      const textX =
        hasImg && slide.imageSide === 'left'
          ? SLIDE_MARGIN_X + imgColW + gap
          : SLIDE_MARGIN_X;

      if (slide.image) {
        const cropW = slide.image.crop ? Math.max(0.01, slide.image.crop.width) : 1;
        const cropH = slide.image.crop ? Math.max(0.01, slide.image.crop.height) : 1;
        const aspect = (slide.image.width * cropW) / Math.max(1, slide.image.height * cropH);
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
        chrome.images.push({
          x: Math.round(imgX),
          y: Math.round(imgY),
          width: Math.round(iw),
          height: Math.round(ih),
          assetId: slide.image.assetId,
          alt: slide.image.alt,
          crop: slide.image.crop,
        });
      }

      if (pageText) {
        chrome.texts.push({
          x: textX,
          y: chrome.bodyTop,
          width: textColW,
          height: maxH,
          text: pageText,
          fontSize: fitted.fontSize,
          color: cColor,
          fontFamily: cFont,
          bold: cBold,
          italic: cItalic,
          underline: cUnderline,
          align: cAlign,
        });
      }

      return makeDraft(idx, pages.length, chrome);
    });
  }

  // 6. TABLE (splits cleanly between data rows, repeating header row on continuation slides!)
  const maxH = Math.max(120, firstChrome.bodyBottom - firstChrome.bodyTop);
  const rawRows = slide.table.rows;
  const colCount = Math.max(1, ...rawRows.map((r) => r.length));
  const colW = Math.floor(contentW / colCount);
  const headerRow = slide.table.hasHeader && rawRows.length > 0 ? rawRows[0] : null;
  const dataRows = headerRow ? rawRows.slice(1) : rawRows;

  const rowHeightFor = (row: readonly string[], fs: number) => {
    const innerW = Math.max(60, colW - 28);
    const maxCellH = Math.max(
      ...row.map((cell) => heightForText(cell, innerW, fs, true)),
      fs * LINE_HEIGHT,
    );
    return Math.ceil(maxCellH + 28);
  };

  let fs =
    !styles.content.autoSize && styles.content.fontSize
      ? Math.max(12, Math.min(200, Math.round(styles.content.fontSize)))
      : TABLE_MAX_FONT;

  if (styles.content.autoSize) {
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
  }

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

  const bodyInk = getReadableDefaultInk(bg);
  const headerFill = slide.headline.showBar ? slide.headline.barColor : slide.design.accentColor;
  const headerInk = getReadableDefaultInk(headerFill);
  const cellBorder = bodyInk === '#FFFFFF' ? '#475569' : '#CBD5E1';
  const bodyFill = bodyInk === '#FFFFFF' ? '#1E293B' : '#FFFFFF';
  const altFill = bodyInk === '#FFFFFF' ? '#273449' : '#F8FAFC';

  return rowPages.map((pageDataRows, idx) => {
    const chrome = buildChrome(slide, idx, false);
    if (idx === 0) attachExtras(chrome);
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
            color: isHeader ? headerInk : cColor,
            fontFamily: cFont,
            bold: isHeader || cBold,
            italic: isHeader ? false : cItalic,
            underline: isHeader ? false : cUnderline,
            align: cAlign,
          });
        }
      }
      y += rh;
    });

    return makeDraft(idx, rowPages.length, chrome);
  });
}

export function resolveDeckSlides(deck: SlideDeck): ResolvedSlide[] {
  const out: ResolvedSlide[] = [];
  for (const slide of deck.slides) {
    out.push(...resolveSingleSlide(slide));
  }
  const totalDeckPages = out.length;
  return out.map((rs, idx) => {
    const pageNumber = idx + 1;
    const source = deck.slides.find((s) => s.id === rs.sourceSlideId);
    const extras = source?.extras;
    const texts = [...rs.texts];
    if (extras && source) {
      const footerInk = getReadableDefaultInk(rs.backgroundColor);
      const footerText = extras.footerText.trim();
      const showNum = extras.showPageNumbers;
      const logoLeft = extras.logo?.corner === 'bottom-left';
      const logoRight = extras.logo?.corner === 'bottom-right';
      const leftPad = logoLeft ? 260 : SLIDE_MARGIN_X;
      const rightPad = logoRight ? 260 : SLIDE_MARGIN_X;
      if (footerText) {
        texts.push({
          x: leftPad,
          y: DEFAULT_SLIDE_HEIGHT - 74,
          width: Math.max(200, DEFAULT_SLIDE_WIDTH - leftPad - rightPad - 120),
          height: 44,
          text: footerText,
          fontSize: 22,
          color: footerInk,
          fontFamily: source.design.fontFamily,
          align: 'left',
        });
      }
      if (showNum) {
        texts.push({
          x: DEFAULT_SLIDE_WIDTH - rightPad - 120,
          y: DEFAULT_SLIDE_HEIGHT - 74,
          width: 120,
          height: 44,
          text: `${pageNumber} / ${totalDeckPages}`,
          fontSize: 22,
          color: footerInk,
          fontFamily: source.design.fontFamily,
          bold: true,
          align: 'right',
        });
      }
    }
    return { ...rs, pageNumber, totalDeckPages, texts };
  });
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
        color:
          r.strokeColor && /^#[0-9a-fA-F]{6}$/.test(r.strokeColor)
            ? r.strokeColor
            : r.fillColor,
        strokeWidth: r.strokeWidth ?? 2,
        fillColor: r.fillColor,
        fillOpacity: 1,
      };
      elements.push(shape);
    }

    for (const s of rs.shapes) {
      const shape: ShapeElement = {
        id: createId(),
        type: 'shape',
        shape: s.shape,
        x: s.x,
        y: s.y,
        width: s.width,
        height: s.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        color: s.color,
        strokeWidth: s.strokeWidth,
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
        crop: img.crop,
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
        italic: t.italic,
        underline: t.underline,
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
