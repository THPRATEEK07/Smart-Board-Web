import {
  computeAllElementsBounds,
  getVisibleElements,
  type WorldRect,
} from '../../core/canvas/viewportCulling';
import type { BoardElement, Slide } from '../../core/model';
import { buildPdfFromPageImages, type ExportResult } from './exporters';
import { renderSlideToCanvas } from './renderSlideToCanvas';

/** Hard cap so huge endless boards never crash browser Canvas memory. */
export const MAX_CANVAS_EXPORT_PX = 4096;
const EXPORT_PADDING = 64;

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeFileStem(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'sketora-canvas'
  );
}

function shiftElement(el: BoardElement, dx: number, dy: number): BoardElement {
  return { ...el, x: el.x + dx, y: el.y + dy };
}

export async function exportBigCanvas(
  slide: Slide,
  projectName: string,
  options: {
    format: 'png' | 'pdf';
    quality: 'standard' | 'high';
    areaBounds?: WorldRect | null;
  },
): Promise<ExportResult> {
  const rawBounds =
    options.areaBounds ?? computeAllElementsBounds(slide.elements);
  if (!rawBounds) {
    return {
      ok: false,
      error: 'This canvas is empty. Add something before exporting.',
    };
  }

  const padded: WorldRect = {
    x: rawBounds.x - EXPORT_PADDING,
    y: rawBounds.y - EXPORT_PADDING,
    width: rawBounds.width + EXPORT_PADDING * 2,
    height: rawBounds.height + EXPORT_PADDING * 2,
  };

  const desiredScale = options.quality === 'high' ? 1.5 : 1;
  const maxEdge = Math.max(padded.width, padded.height);
  const safeScale = Math.min(desiredScale, MAX_CANVAS_EXPORT_PX / Math.max(1, maxEdge));

  // Shift only elements intersecting the export area into a clean origin-based slide
  // so `renderSlideToCanvas` handles Hindi text, grids, crops, fills, and highlighter 1:1.
  const clippedElements = getVisibleElements(slide.elements, padded).map((el) =>
    shiftElement(el, -padded.x, -padded.y),
  );
  const virtualSlide: Slide = {
    id: `${slide.id}-export`,
    width: Math.max(1, Math.round(padded.width)),
    height: Math.max(1, Math.round(padded.height)),
    background: slide.background,
    elements: clippedElements,
  };

  try {
    const canvas = await renderSlideToCanvas(virtualSlide, safeScale);
    if (options.format === 'png') {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
          'image/png',
        );
      });
      triggerDownload(blob, `${safeFileStem(projectName)}-canvas.png`);
      return { ok: true };
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('JPEG encode failed'))),
        'image/jpeg',
        0.92,
      );
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const pdfBytes = await buildPdfFromPageImages([
      {
        bytes,
        format: 'jpg',
        width: Math.round(canvas.width * 0.5),
        height: Math.round(canvas.height * 0.5),
      },
    ]);
    const pdfBuf = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(pdfBuf).set(pdfBytes);
    triggerDownload(
      new Blob([pdfBuf], { type: 'application/pdf' }),
      `${safeFileStem(projectName)}-canvas.pdf`,
    );
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not export this canvas area. Try a smaller selection or Standard quality.',
    };
  }
}
