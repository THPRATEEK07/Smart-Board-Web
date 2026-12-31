import { createBlankSlide, DEFAULT_SLIDE_HEIGHT, DEFAULT_SLIDE_WIDTH, type BoardImageElement, type Slide } from '../../core/model';
import { saveImageAsset } from '../../core/persistence/assets';
import { createId } from '../../shared/utils/id';

export interface PdfImportProgress {
  currentPage: number;
  totalPages: number;
}

export type PdfImportResult =
  | { ok: true; slides: Slide[] }
  | { ok: false; cancelled?: boolean; error: string };

const MAX_RENDER_WIDTH = 1600;

async function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not convert PDF page to image'));
      },
      'image/png',
      0.92,
    );
  });
}

/**
 * Lazily imports `pdfjs-dist` and its local bundled worker (zero CDN calls),
 * renders each PDF page to a bitmap stored in IndexedDB `assets`, and returns
 * slides containing locked background images ready for annotation.
 */
export async function importPdfToSlides(
  file: File,
  options?: {
    onProgress?: (progress: PdfImportProgress) => void;
    signal?: AbortSignal;
  },
): Promise<PdfImportResult> {
  if (
    !file.type.includes('pdf') &&
    !file.name.toLowerCase().endsWith('.pdf')
  ) {
    return { ok: false, error: 'Please choose a PDF file (.pdf).' };
  }

  let pdfjsLib: typeof import('pdfjs-dist');
  let workerUrl: string;
  try {
    const [lib, workerMod] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjsLib = lib;
    workerUrl = workerMod.default;
  } catch {
    return { ok: false, error: 'Could not load the PDF reader. Please reload and try again.' };
  }

  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    return { ok: false, error: 'Could not read that PDF file. Please try again.' };
  }

  let task: import('pdfjs-dist').PDFDocumentLoadingTask;
  let pdfDoc: import('pdfjs-dist').PDFDocumentProxy;
  try {
    task = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    pdfDoc = await task.promise;
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/password/i.test(message)) {
      return { ok: false, error: 'That PDF is locked with a password. Please unlock it first.' };
    }
    return { ok: false, error: 'Could not open that PDF file. It may be damaged.' };
  }

  const totalPages = pdfDoc.numPages;
  const slides: Slide[] = [];

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      if (options?.signal?.aborted) {
        return { ok: false, cancelled: true, error: 'PDF import was cancelled.' };
      }
      options?.onProgress?.({ currentPage: pageNum, totalPages });

      const page = await pdfDoc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const renderScale = Math.min(2, MAX_RENDER_WIDTH / Math.max(1, baseViewport.width));
      const viewport = page.getViewport({ scale: renderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return { ok: false, error: 'Could not prepare the page canvas for PDF import.' };
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      if (options?.signal?.aborted) {
        return { ok: false, cancelled: true, error: 'PDF import was cancelled.' };
      }

      const blob = await canvasToBlob(canvas);
      const assetId = await saveImageAsset(blob, 'image/png');

      // Fit rendered PDF page neatly inside standard 1920x1080 slide coordinates.
      const fitScale = Math.min(
        DEFAULT_SLIDE_WIDTH / canvas.width,
        DEFAULT_SLIDE_HEIGHT / canvas.height,
      );
      const imgW = canvas.width * fitScale;
      const imgH = canvas.height * fitScale;
      const imgEl: BoardImageElement = {
        id: createId(),
        type: 'image',
        assetId,
        x: (DEFAULT_SLIDE_WIDTH - imgW) / 2,
        y: (DEFAULT_SLIDE_HEIGHT - imgH) / 2,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        width: imgW,
        height: imgH,
        alt: `PDF page ${pageNum}`,
        locked: true,
      };
      slides.push(
        createBlankSlide({
          background: { type: 'solid', color: '#FFFFFF' },
          elements: [imgEl],
        }),
      );
    }
    return { ok: true, slides };
  } catch {
    return { ok: false, error: 'Stopped while reading PDF pages. Please try a smaller file.' };
  } finally {
    await task.destroy().catch(() => undefined);
  }
}
