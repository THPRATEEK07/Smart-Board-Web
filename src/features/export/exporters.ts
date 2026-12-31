import type { Slide } from '../../core/model';
import { renderSlideToCanvas } from './renderSlideToCanvas';

export interface ExportProgress {
  currentPage: number;
  totalPages: number;
}

export type ExportResult =
  | { ok: true }
  | { ok: false; cancelled?: boolean; error: string };

function safeFileStem(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return cleaned || 'smartboard';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function canvasToBytes(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality = 0.92,
): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Could not encode image'));
      },
      mimeType,
      quality,
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function exportSlideAsPng(
  slide: Slide,
  projectName: string,
  pageNumber: number,
  pixelScale = 1.5,
): Promise<ExportResult> {
  try {
    const canvas = await renderSlideToCanvas(slide, pixelScale);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('PNG export failed'));
      }, 'image/png');
    });
    triggerDownload(blob, `${safeFileStem(projectName)}-page-${pageNumber}.png`);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not export this page as PNG. Please try again.' };
  }
}

/**
 * Builds PDF bytes using lazy-loaded `pdf-lib` from pre-rendered page image bytes.
 * Separated so unit tests can verify PDF generation and large-deck handling without
 * needing a real browser canvas.
 */
export async function buildPdfFromPageImages(
  pages: readonly { bytes: Uint8Array; format: 'png' | 'jpg'; width: number; height: number }[],
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();

  for (const pageImg of pages) {
    if (signal?.aborted) {
      throw new DOMException('Cancelled', 'AbortError');
    }
    const embedded =
      pageImg.format === 'png'
        ? await pdf.embedPng(pageImg.bytes)
        : await pdf.embedJpg(pageImg.bytes);
    const page = pdf.addPage([pageImg.width, pageImg.height]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: pageImg.width,
      height: pageImg.height,
    });
  }

  return pdf.save();
}

export async function exportSlidesAsPdf(
  slides: readonly Slide[],
  projectName: string,
  options?: {
    pixelScale?: number;
    onProgress?: (progress: ExportProgress) => void;
    signal?: AbortSignal;
  },
): Promise<ExportResult> {
  if (slides.length === 0) {
    return { ok: false, error: 'Please select at least one page to export.' };
  }

  const scale = options?.pixelScale ?? 1;
  // Use JPEG for large decks (>15 pages) to keep exported PDF size & memory practical.
  const useJpeg = slides.length > 15;

  try {
    const rendered: Array<{
      bytes: Uint8Array;
      format: 'png' | 'jpg';
      width: number;
      height: number;
    }> = [];

    for (let i = 0; i < slides.length; i += 1) {
      if (options?.signal?.aborted) {
        return { ok: false, cancelled: true, error: 'Export cancelled.' };
      }
      const slide = slides[i];
      if (!slide) continue;
      options?.onProgress?.({ currentPage: i + 1, totalPages: slides.length });

      const canvas = await renderSlideToCanvas(slide, scale);
      const bytes = await canvasToBytes(
        canvas,
        useJpeg ? 'image/jpeg' : 'image/png',
        0.9,
      );
      rendered.push({
        bytes,
        format: useJpeg ? 'jpg' : 'png',
        width: slide.width * 0.5,
        height: slide.height * 0.5,
      });
    }

    const pdfBytes = await buildPdfFromPageImages(rendered, options?.signal);
    const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(pdfBuffer).set(pdfBytes);
    triggerDownload(
      new Blob([pdfBuffer], { type: 'application/pdf' }),
      `${safeFileStem(projectName)}.pdf`,
    );
    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, cancelled: true, error: 'Export cancelled.' };
    }
    return { ok: false, error: 'Could not create the PDF file. Please try fewer pages or Standard quality.' };
  }
}
