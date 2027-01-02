import {
  screenToSlide,
  type Point2D,
  type ViewportState,
} from '../../core/canvas/coordinates';
import type { BoardImageElement, Slide } from '../../core/model';
import { saveImageAsset } from '../../core/persistence/assets';
import { createId } from '../../shared/utils/id';

export const MAX_IMAGE_DIMENSION = 1600;
export const MAX_IMAGE_FILE_BYTES = 20 * 1024 * 1024;

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const ALLOWED_EXTENSIONS = /\.(png|jpe?g|webp|gif|svg)$/i;

export function isSupportedImageFile(file: { name: string; type: string }): boolean {
  if (file.type && ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    return true;
  }
  return ALLOWED_EXTENSIONS.test(file.name);
}

export interface ProcessedImage {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  alt: string;
}

function stripExtension(name: string): string {
  return name.replace(/\.[^.]+$/, '').slice(0, 120) || 'Image';
}

function computeScaledSize(
  naturalWidth: number,
  naturalHeight: number,
  maxDim = MAX_IMAGE_DIMENSION,
): { width: number; height: number } {
  const safeW = Math.max(1, naturalWidth);
  const safeH = Math.max(1, naturalHeight);
  const longest = Math.max(safeW, safeH);
  if (longest <= maxDim) {
    return { width: Math.round(safeW), height: Math.round(safeH) };
  }
  const scale = maxDim / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function loadViaImageElement(
  blob: Blob,
): Promise<{ source: HTMLImageElement; width: number; height: number; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new window.Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width || 600;
      const height = img.naturalHeight || img.height || 400;
      resolve({
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Could not save processed image.'));
        }
      },
      mimeType,
      mimeType === 'image/jpeg' ? 0.85 : undefined,
    );
  });
}

/**
 * Decodes PNG, JPG, WebP, GIF (still frame), and SVG (rasterised to PNG bitmap),
 * respects EXIF photo orientation where supported, and shrinks very large images.
 */
export async function processImageFile(
  file: File,
): Promise<{ ok: true; data: ProcessedImage } | { ok: false; error: string }> {
  if (!isSupportedImageFile(file)) {
    return {
      ok: false,
      error: 'Please choose a PNG, JPG, WebP, GIF, or SVG image.',
    };
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return {
      ok: false,
      error: 'That image is too large. Please pick an image smaller than 20 MB.',
    };
  }

  try {
    const isSvg =
      file.type.toLowerCase() === 'image/svg+xml' || /\.svg$/i.test(file.name);
    const isOpaquePhoto =
      file.type.toLowerCase() === 'image/jpeg' ||
      file.type.toLowerCase() === 'image/jpg' ||
      /\.jpe?g$/i.test(file.name);
    const targetMime = isOpaquePhoto ? 'image/jpeg' : 'image/png';

    let drawSource: CanvasImageSource;
    let naturalWidth: number;
    let naturalHeight: number;
    let cleanup: () => void = () => {};

    if (!isSvg && typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, {
          imageOrientation: 'from-image',
        });
        drawSource = bitmap;
        naturalWidth = bitmap.width;
        naturalHeight = bitmap.height;
        cleanup = () => bitmap.close();
      } catch {
        const fallback = await loadViaImageElement(file);
        drawSource = fallback.source;
        naturalWidth = fallback.width;
        naturalHeight = fallback.height;
        cleanup = fallback.cleanup;
      }
    } else {
      const loaded = await loadViaImageElement(file);
      drawSource = loaded.source;
      naturalWidth = loaded.width;
      naturalHeight = loaded.height;
      cleanup = loaded.cleanup;
    }

    try {
      const scaled = computeScaledSize(naturalWidth, naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = scaled.width;
      canvas.height = scaled.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return { ok: false, error: 'Could not prepare the image on this browser.' };
      }
      if (isOpaquePhoto) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, scaled.width, scaled.height);
      }
      ctx.drawImage(drawSource, 0, 0, scaled.width, scaled.height);
      const outputBlob = await canvasToBlob(canvas, targetMime);
      return {
        ok: true,
        data: {
          blob: outputBlob,
          mimeType: targetMime,
          width: scaled.width,
          height: scaled.height,
          alt: stripExtension(file.name),
        },
      };
    } finally {
      cleanup();
    }
  } catch {
    return {
      ok: false,
      error: 'Could not open that image. It may be damaged or unsupported.',
    };
  }
}

/**
 * Fits an imported image nicely inside the visible page centre (max 65% of page).
 */
export async function createCenteredImageElement(
  processed: ProcessedImage,
  slide: Slide,
  viewport: ViewportState & { containerWidth: number; containerHeight: number },
  isCanvas = false,
): Promise<BoardImageElement> {
  const assetId = await saveImageAsset(processed.blob, processed.mimeType);

  const safeScale = Math.max(0.1, viewport.scale);
  const maxSlideW =
    isCanvas && viewport.containerWidth > 0
      ? (viewport.containerWidth * 0.6) / safeScale
      : slide.width * 0.65;
  const maxSlideH =
    isCanvas && viewport.containerHeight > 0
      ? (viewport.containerHeight * 0.6) / safeScale
      : slide.height * 0.65;
  const fitRatio = isCanvas
    ? Math.min(maxSlideW / processed.width, maxSlideH / processed.height, 1 / safeScale)
    : Math.min(1, maxSlideW / processed.width, maxSlideH / processed.height);
  const width = Math.max(isCanvas ? 20 : 80, Math.round(processed.width * fitRatio));
  const height = Math.max(isCanvas ? 20 : 80, Math.round(processed.height * fitRatio));

  const centerScreen: Point2D =
    viewport.containerWidth > 0 && viewport.containerHeight > 0
      ? { x: viewport.containerWidth / 2, y: viewport.containerHeight / 2 }
      : {
          x: (slide.width / 2) * viewport.scale + viewport.offsetX,
          y: (slide.height / 2) * viewport.scale + viewport.offsetY,
        };
  const centerSlide = screenToSlide(centerScreen, viewport);
  const x = isCanvas
    ? centerSlide.x - width / 2
    : Math.max(24, Math.min(slide.width - width - 24, centerSlide.x - width / 2));
  const y = isCanvas
    ? centerSlide.y - height / 2
    : Math.max(24, Math.min(slide.height - height - 24, centerSlide.y - height / 2));

  return {
    id: createId(),
    type: 'image',
    assetId,
    x,
    y,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    width,
    height,
    alt: processed.alt,
  };
}
