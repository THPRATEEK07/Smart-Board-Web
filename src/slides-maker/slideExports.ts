import type { ImageCrop, ShapeKind, TextFontId } from '../core/model';
import { getAssetUrl } from '../core/persistence/assets';
import { exportSlideAsPng, exportSlidesAsPdf } from '../features/export/exporters';
import { convertResolvedSlidesToSmartboard } from './layoutEngine';
import type { ResolvedSlide } from './types';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFileStem(title: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'sketora-slides'
  );
}

function mapFontForPptx(fontId: TextFontId): string {
  switch (fontId) {
    case 'lora':
      return 'Georgia';
    case 'jetbrains-mono':
      return 'Courier New';
    case 'patrick-hand':
      return 'Comic Sans MS';
    case 'noto-sans-devanagari':
      return 'Noto Sans Devanagari';
    case 'poppins':
      return 'Poppins';
    case 'fredoka':
      return 'Fredoka';
    default:
      return 'Atkinson Hyperlegible';
  }
}

function mapShapeForPptx(kind: ShapeKind): string {
  switch (kind) {
    case 'circle':
    case 'ellipse':
      return 'ellipse';
    case 'triangle':
      return 'triangle';
    case 'right-triangle':
      return 'rtTriangle';
    case 'rhombus':
      return 'diamond';
    case 'pentagon':
      return 'pentagon';
    case 'hexagon':
      return 'hexagon';
    case 'octagon':
      return 'octagon';
    case 'star':
      return 'star5';
    case 'rounded-rectangle':
      return 'roundRect';
    case 'arrow':
      return 'rightArrow';
    default:
      return 'rect';
  }
}

async function assetToDataUrl(assetId: string, crop?: ImageCrop): Promise<string | null> {
  const url = await getAssetUrl(assetId);
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const c = crop ?? { x: 0, y: 0, width: 1, height: 1 };
      const sx = Math.round(img.naturalWidth * c.x);
      const sy = Math.round(img.naturalHeight * c.y);
      const sw = Math.max(1, Math.round(img.naturalWidth * c.width));
      const sh = Math.max(1, Math.round(img.naturalHeight * c.height));
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function stripHash(hex: string): string {
  return hex.replace(/^#/, '').slice(0, 6).toUpperCase();
}

export async function exportMakerSlideToPng(
  slide: ResolvedSlide,
  title: string,
): Promise<void> {
  const [smartSlide] = convertResolvedSlidesToSmartboard([slide]);
  if (!smartSlide) return;
  const res = await exportSlideAsPng(smartSlide, title, slide.pageNumber, 1.5);
  if (!res.ok) {
    throw new Error(res.error);
  }
}

export async function exportMakerDeckToPdf(
  resolved: readonly ResolvedSlide[],
  title: string,
): Promise<void> {
  const smartSlides = convertResolvedSlidesToSmartboard(resolved);
  const res = await exportSlidesAsPdf(smartSlides, title, { pixelScale: 1 });
  if (!res.ok) {
    throw new Error(res.error);
  }
}

/**
 * Lazy-loads `pptxgenjs` ONLY when the teacher clicks Download PowerPoint (.pptx).
 * Produces an editable 16:9 presentation with text boxes, shapes, rects, and cropped images.
 */
export async function exportMakerDeckToPptx(
  resolved: readonly ResolvedSlide[],
  title: string,
): Promise<void> {
  const mod = await import('pptxgenjs');
  const PptxGenJS = mod.default;
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'WIDE_16_9', width: 13.333, height: 7.5 });
  pptx.layout = 'WIDE_16_9';
  pptx.title = title.trim() || 'SKETORA Slides';

  const toInX = (px: number) => (px / 1920) * 13.333;
  const toInY = (px: number) => (px / 1080) * 7.5;
  const toPt = (px: number) => Math.max(8, Math.round(px * 0.5));

  for (const rs of resolved) {
    const pptSlide = pptx.addSlide();
    pptSlide.background = { color: stripHash(rs.backgroundColor) };

    for (const r of rs.rects) {
      pptSlide.addShape('rect', {
        x: toInX(r.x),
        y: toInY(r.y),
        w: toInX(r.width),
        h: toInY(r.height),
        fill: { color: stripHash(r.fillColor) },
        line: r.strokeColor
          ? { color: stripHash(r.strokeColor.startsWith('#') ? r.strokeColor : '#CBD5E1'), width: 1 }
          : { type: 'none' },
      });
    }

    for (const s of rs.shapes) {
      pptSlide.addShape(mapShapeForPptx(s.shape) as Parameters<typeof pptSlide.addShape>[0], {
        x: toInX(s.x),
        y: toInY(s.y),
        w: toInX(s.width),
        h: toInY(s.height),
        fill: { type: 'none' },
        line: { color: stripHash(s.color), width: Math.max(1.5, s.strokeWidth * 0.4) },
      });
    }

    for (const img of rs.images) {
      const dataUrl = await assetToDataUrl(img.assetId, img.crop);
      if (!dataUrl) continue;
      pptSlide.addImage({
        data: dataUrl,
        x: toInX(img.x),
        y: toInY(img.y),
        w: toInX(img.width),
        h: toInY(img.height),
        altText: img.alt,
      });
    }

    for (const t of rs.texts) {
      pptSlide.addText(t.text, {
        x: toInX(t.x),
        y: toInY(t.y),
        w: toInX(t.width),
        h: toInY(Math.max(t.height, t.fontSize * 1.6)),
        fontFace: mapFontForPptx(t.fontFamily),
        fontSize: toPt(t.fontSize),
        color: stripHash(t.color),
        bold: Boolean(t.bold),
        italic: Boolean(t.italic),
        underline: t.underline ? { style: 'sng' } : undefined,
        align: t.align ?? 'left',
        valign: 'top',
        wrap: true,
        margin: 0,
      });
    }
  }

  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  triggerDownload(blob, `${safeFileStem(title)}.pptx`);
}
