import { createId } from '../../shared/utils/id';
import { getDatabase, type StoredAsset } from './db';

const objectUrlCache = new Map<string, string>();
const dataUrlCache = new Map<string, string>();
const pendingUrlLoads = new Map<string, Promise<string | null>>();

export async function saveImageAsset(
  blob: Blob,
  mimeType: string,
  preferredId?: string,
): Promise<string> {
  const id = preferredId ?? createId();
  const asset: StoredAsset = {
    id,
    mimeType,
    blob,
    createdAt: Date.now(),
  };
  const db = await getDatabase();
  await db.put('assets', asset);

  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const existing = objectUrlCache.get(id);
    if (existing) {
      URL.revokeObjectURL(existing);
    }
    objectUrlCache.set(id, URL.createObjectURL(blob));
  }
  return id;
}

export async function getStoredAsset(assetId: string): Promise<StoredAsset | undefined> {
  const db = await getDatabase();
  return db.get('assets', assetId);
}

/**
 * Caches a temporary object URL immediately (helpful for unit tests or newly added images).
 */
export function registerAssetPreviewUrl(assetId: string, url: string): void {
  objectUrlCache.set(assetId, url);
}

export async function getAssetUrl(assetId: string): Promise<string | null> {
  const cached = objectUrlCache.get(assetId);
  if (cached) return cached;

  const inflight = pendingUrlLoads.get(assetId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const stored = await getStoredAsset(assetId);
      if (!stored) return null;
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        return null;
      }
      const url = URL.createObjectURL(stored.blob);
      objectUrlCache.set(assetId, url);
      return url;
    } catch {
      return null;
    } finally {
      pendingUrlLoads.delete(assetId);
    }
  })();

  pendingUrlLoads.set(assetId, promise);
  return promise;
}

export function getCachedAssetUrl(assetId: string): string | null {
  return objectUrlCache.get(assetId) ?? dataUrlCache.get(assetId) ?? null;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not encode file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function exportAssetsForIds(
  assetIds: readonly string[],
): Promise<Array<{ id: string; mimeType: string; dataUrl: string }>> {
  const uniqueIds = Array.from(new Set(assetIds));
  const out: Array<{ id: string; mimeType: string; dataUrl: string }> = [];
  for (const id of uniqueIds) {
    const stored = await getStoredAsset(id);
    if (!stored) continue;
    const dataUrl = await blobToDataUrl(stored.blob);
    dataUrlCache.set(id, dataUrl);
    out.push({ id: stored.id, mimeType: stored.mimeType, dataUrl });
  }
  return out;
}
