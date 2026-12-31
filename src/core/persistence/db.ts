import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  parseProjectDocument,
  type Project,
  type ProjectDocument,
  type Slide,
} from '../model';

export const DB_NAME = 'universal-smartboard';
export const DB_VERSION = 1;

export interface StoredAsset {
  id: string;
  mimeType: string;
  blob: Blob;
  createdAt: number;
}

interface SmartboardDbSchema extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-updated': number };
  };
  slides: {
    key: string;
    value: Slide;
  };
  assets: {
    key: string;
    value: StoredAsset;
  };
}

let dbPromise: Promise<IDBPDatabase<SmartboardDbSchema>> | null = null;

export function getDatabase(): Promise<IDBPDatabase<SmartboardDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<SmartboardDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('slides')) {
          db.createObjectStore('slides', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('assets')) {
          db.createObjectStore('assets', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export type LoadLatestResult =
  | { status: 'empty' }
  | { status: 'ok'; document: ProjectDocument }
  | { status: 'corrupted'; message: string; rawData: unknown };

export interface ProjectSummary {
  id: string;
  name: string;
  pageCount: number;
  updatedAt: number;
}

export async function listAllProjectSummaries(): Promise<ProjectSummary[]> {
  const db = await getDatabase();
  const projects = await db.getAllFromIndex('projects', 'by-updated');
  return projects
    .slice()
    .reverse()
    .map((p) => ({
      id: p.id,
      name: p.name,
      pageCount: p.slideIds.length,
      updatedAt: p.updatedAt,
    }));
}

export async function loadProjectDocumentById(projectId: string): Promise<LoadLatestResult> {
  const db = await getDatabase();
  const project = await db.get('projects', projectId);
  if (!project) return { status: 'empty' };

  const rawSlides = await Promise.all(
    project.slideIds.map((slideId) => db.get('slides', slideId)),
  );
  const candidate = {
    project,
    slides: rawSlides.filter((slide): slide is Slide => slide !== undefined),
  };

  const parsed = parseProjectDocument(candidate);
  if (!parsed.ok) {
    return {
      status: 'corrupted',
      message: parsed.error,
      rawData: candidate,
    };
  }
  return { status: 'ok', document: parsed.data };
}

export async function deleteProjectById(projectId: string): Promise<void> {
  const db = await getDatabase();
  const tx = db.transaction(['projects', 'slides'], 'readwrite');
  const project = await tx.objectStore('projects').get(projectId);
  if (project) {
    await tx.objectStore('projects').delete(projectId);
    for (const slideId of project.slideIds) {
      await tx.objectStore('slides').delete(slideId);
    }
  }
  await tx.done;
}

/**
 * Loads the most recently updated project and validates it with Zod.
 * Never deletes or overwrites invalid saved data.
 */
export async function loadLatestProjectDocument(): Promise<LoadLatestResult> {
  const db = await getDatabase();
  const projects = await db.getAllFromIndex('projects', 'by-updated');
  const latest = projects[projects.length - 1];
  if (!latest) {
    return { status: 'empty' };
  }
  return loadProjectDocumentById(latest.id);
}

/**
 * Writes only the changed project metadata and dirty slides in one transaction.
 */
export async function saveDirtyProjectChanges(
  project: Project,
  slidesById: Record<string, Slide>,
  dirtySlideIds: readonly string[],
  projectDirty: boolean,
): Promise<void> {
  if (!projectDirty && dirtySlideIds.length === 0) return;

  const db = await getDatabase();
  const tx = db.transaction(['projects', 'slides'], 'readwrite');
  if (projectDirty) {
    await tx.objectStore('projects').put(project);
  }
  const slidesStore = tx.objectStore('slides');
  for (const slideId of dirtySlideIds) {
    const slide = slidesById[slideId];
    if (slide) {
      await slidesStore.put(slide);
    }
  }
  await tx.done;
}

export async function saveFullDocument(doc: ProjectDocument): Promise<void> {
  const slidesById: Record<string, Slide> = {};
  for (const slide of doc.slides) {
    slidesById[slide.id] = slide;
  }
  await saveDirtyProjectChanges(doc.project, slidesById, doc.project.slideIds, true);
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    return false;
  }
  return false;
}

export function downloadBackupFile(data: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
