import {
  parseProjectDocument,
  type BackupAsset,
  type ParseResult,
  type ProjectDocument,
  type Slide,
} from '../model';
import { createId } from '../../shared/utils/id';

export const MAX_BACKUP_FILE_BYTES = 25 * 1024 * 1024;

/**
 * Parses and validates an untrusted backup JSON string, returning a fresh
 * copy with new project/slide/asset IDs so opening a backup never overwrites
 * existing saved work.
 */
export function parseBackupAsNewCopy(rawText: string): ParseResult<ProjectDocument> {
  if (!rawText.trim()) {
    return {
      ok: false,
      error: 'That file is empty. Please choose a SKETORA backup file.',
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error:
        'Could not open that file because it is damaged or not a SKETORA backup.',
    };
  }

  const result = parseProjectDocument(parsedJson);
  if (!result.ok) {
    return {
      ok: false,
      error: `Could not open that file: ${result.error} Your current board is safe.`,
    };
  }

  return { ok: true, data: cloneAsNewProjectCopy(result.data) };
}

/**
 * Assigns fresh IDs to the project, every page, elements, and embedded assets
 * so the backup is stored alongside existing work instead of overwriting it.
 */
export function cloneAsNewProjectCopy(source: ProjectDocument): ProjectDocument {
  const assetIdMap = new Map<string, string>();
  const clonedAssets: BackupAsset[] = (source.assets ?? []).map((asset) => {
    const newAssetId = createId();
    assetIdMap.set(asset.id, newAssetId);
    return { ...asset, id: newAssetId };
  });

  const slideIdMap = new Map<string, string>();
  const clonedSlides: Slide[] = source.slides.map((slide) => {
    const newSlideId = createId();
    slideIdMap.set(slide.id, newSlideId);
    const groupIdMap = new Map<string, string>();
    const mapGroup = (oldId?: string) => {
      if (!oldId) return undefined;
      const existing = groupIdMap.get(oldId);
      if (existing) return existing;
      const next = createId();
      groupIdMap.set(oldId, next);
      return next;
    };
    return {
      ...slide,
      id: newSlideId,
      elements: slide.elements.map((element) => {
        const nextGroup = mapGroup(element.groupId);
        const groupPatch = nextGroup ? { groupId: nextGroup } : {};
        if (element.type === 'image') {
          const remapped = assetIdMap.get(element.assetId) ?? element.assetId;
          const remappedOriginal = element.originalAssetId
            ? (assetIdMap.get(element.originalAssetId) ?? element.originalAssetId)
            : undefined;
          return {
            ...element,
            id: createId(),
            assetId: remapped,
            ...(remappedOriginal ? { originalAssetId: remappedOriginal } : {}),
            ...groupPatch,
            ...(element.crop ? { crop: { ...element.crop } } : {}),
          };
        }
        return { ...element, id: createId(), ...groupPatch };
      }),
    };
  });

  const nextSlideIds = source.project.slideIds
    .map((oldId) => slideIdMap.get(oldId))
    .filter((id): id is string => id !== undefined);

  const rawName = source.project.name.trim() || 'Untitled lesson';
  const copyName = rawName.endsWith('(copy)') ? rawName : `${rawName} (copy)`;

  return {
    project: {
      ...source.project,
      id: createId(),
      name: copyName,
      slideIds: nextSlideIds,
      updatedAt: Date.now(),
    },
    slides: clonedSlides,
    ...(clonedAssets.length > 0 ? { assets: clonedAssets } : {}),
  };
}

export async function readBackupFile(file: File): Promise<ParseResult<ProjectDocument>> {
  if (file.size > MAX_BACKUP_FILE_BYTES) {
    return {
      ok: false,
      error: 'That file is too large to open safely. Please pick a smaller backup file.',
    };
  }

  try {
    const text = await file.text();
    return parseBackupAsNewCopy(text);
  } catch {
    return {
      ok: false,
      error: 'Could not read that file. Please try selecting it again.',
    };
  }
}
