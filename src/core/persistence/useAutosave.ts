import { useCallback, useEffect, useRef, useState } from 'react';
import { useHistoryStore } from '../history/historyStore';
import { createDefaultProject, type BoardType, type ProjectDocument } from '../model';
import { cloneAsNewProjectCopy } from './backup';
import { useDocumentStore, useToolStore } from '../store';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../../shared/tokens/contrast';
import {
  dataUrlToBlob,
  exportAssetsForIds,
  saveImageAsset,
} from './assets';
import {
  deleteProjectById as deleteStoredProject,
  downloadBackupFile,
  listAllProjectSummaries,
  loadLatestProjectDocument,
  loadProjectDocumentById,
  requestPersistentStorage,
  saveDirtyProjectChanges,
  saveFullDocument,
  type LoadLatestResult,
} from './db';
import { acquireTabLock } from './tabLock';

export type SaveStatus =
  'loading' | 'saved' | 'saving' | 'error' | 'corrupted' | 'readonly';

const AUTOSAVE_DEBOUNCE_MS = 1000;

function ensureReadableInkForSlide(backgroundColor: string) {
  const toolState = useToolStore.getState();
  if (getContrastRatio(toolState.color, backgroundColor) < MIN_VISIBLE_CONTRAST_RATIO) {
    toolState.setColor(getReadableDefaultInk(backgroundColor));
  }
}

export function useAutosave() {
  const [status, setStatus] = useState<SaveStatus>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const corruptedDataRef = useRef<unknown>(null);
  const readyToSaveRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const isReadOnlyRef = useRef(false);

  const flushNow = useCallback(async () => {
    if (!readyToSaveRef.current || isReadOnlyRef.current) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const state = useDocumentStore.getState();
    if (!state.projectDirty && state.dirtySlideIds.length === 0) return;

    const slideIdsToSave = [...state.dirtySlideIds];
    const saveProject = state.projectDirty;
    setStatus('saving');
    try {
      await saveDirtyProjectChanges(
        state.project,
        state.slidesById,
        slideIdsToSave,
        saveProject,
      );
      useDocumentStore.getState().markSaved(slideIdsToSave, saveProject);
      setStatus('saved');
      setErrorMessage(null);
    } catch {
      setStatus('error');
      setErrorMessage('Could not save changes to this device.');
    }
  }, []);

  const loadLatestFromStorage = useCallback(
    async (isCancelled: () => boolean, isResume = false) => {
      try {
        let result: LoadLatestResult | null = null;
        if (!isResume) {
          let requestedId: string | null = null;
          try {
            requestedId = window.sessionStorage.getItem('sb_open_project_id');
            if (requestedId) window.sessionStorage.removeItem('sb_open_project_id');
          } catch {
            requestedId = null;
          }
          if (requestedId) {
            result = await loadProjectDocumentById(requestedId);
          }
        }
        if (!result || result.status === 'empty') {
          result = await loadLatestProjectDocument();
        }
        if (isCancelled()) return;

        if (result.status === 'corrupted') {
          corruptedDataRef.current = result.rawData;
          readyToSaveRef.current = false;
          setStatus('corrupted');
          setErrorMessage(result.message);
          return;
        }

        if (result.status === 'ok') {
          useDocumentStore.getState().loadDocument(result.document);
          if (isResume) {
            useHistoryStore.getState().resetAllHistory();
          }
          const firstSlide = result.document.slides[0];
          if (firstSlide) {
            ensureReadableInkForSlide(firstSlide.background.color);
          }
        } else if (!isReadOnlyRef.current && !isResume) {
          const current = useDocumentStore.getState();
          const slides = current.project.slideIds
            .map((id) => current.slidesById[id])
            .filter((slide) => slide !== undefined);
          await saveFullDocument({ project: current.project, slides });
          useDocumentStore.getState().markSaved(current.project.slideIds, true);
        }

        readyToSaveRef.current = true;
        if (!isReadOnlyRef.current) {
          const current = useDocumentStore.getState();
          if (current.projectDirty || current.dirtySlideIds.length > 0) {
            void flushNow();
          } else {
            setStatus('saved');
          }
        }
      } catch {
        if (isCancelled()) return;
        readyToSaveRef.current = true;
        setStatus('error');
        setErrorMessage('Could not read saved work from this device.');
      }
    },
    [flushNow],
  );

  useEffect(() => {
    let cancelled = false;
    let initialized = false;

    const lockHandle = acquireTabLock({
      onStatusChange: (lockStatus) => {
        if (cancelled) return;
        if (lockStatus === 'readonly') {
          isReadOnlyRef.current = true;
          setStatus('readonly');
        } else {
          isReadOnlyRef.current = false;
        }
        if (!initialized) {
          initialized = true;
          void requestPersistentStorage();
          void loadLatestFromStorage(() => cancelled, false);
        }
      },
      onResume: () => {
        if (cancelled) return;
        const current = useDocumentStore.getState();
        // Only overwrite in-memory state when no local changes are waiting to flush.
        if (!current.projectDirty && current.dirtySlideIds.length === 0) {
          void loadLatestFromStorage(() => cancelled, true);
        } else {
          void flushNow();
        }
      },
    });

    return () => {
      cancelled = true;
      lockHandle.release();
    };
  }, [flushNow, loadLatestFromStorage]);

  // Debounced autosave ~1s after last change.
  const dirtySlideIds = useDocumentStore((state) => state.dirtySlideIds);
  const projectDirty = useDocumentStore((state) => state.projectDirty);
  const updatedAt = useDocumentStore((state) => state.project.updatedAt);

  useEffect(() => {
    if (!readyToSaveRef.current || isReadOnlyRef.current) return;
    if (!projectDirty && dirtySlideIds.length === 0) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      void flushNow();
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [dirtySlideIds, flushNow, projectDirty, updatedAt]);

  // Flush when tab becomes hidden or closes.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushNow();
      }
    };
    const handlePageHide = () => {
      void flushNow();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [flushNow]);

  const downloadBackup = useCallback(async () => {
    if (corruptedDataRef.current !== null) {
      downloadBackupFile(corruptedDataRef.current, 'sketora-recovery.json');
      return;
    }
    const state = useDocumentStore.getState();
    const slides = state.project.slideIds
      .map((id) => state.slidesById[id])
      .filter((slide) => slide !== undefined);
    const assetIds: string[] = [];
    for (const slide of slides) {
      for (const el of slide.elements) {
        if (el.type === 'image') {
          assetIds.push(el.assetId);
          if (el.originalAssetId) assetIds.push(el.originalAssetId);
        }
      }
    }
    const assets = assetIds.length > 0 ? await exportAssetsForIds(assetIds) : [];
    const safeName = state.project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    downloadBackupFile(
      { project: state.project, slides, ...(assets.length > 0 ? { assets } : {}) },
      `${safeName || 'sketora'}-backup.json`,
    );
  }, []);

  /**
   * Opens a validated backup copy as a brand-new project in storage so the
   * teacher's previously saved board is never overwritten.
   */
  const openBackupCopy = useCallback(async (doc: ProjectDocument): Promise<boolean> => {
    if (isReadOnlyRef.current) return false;
    setStatus('saving');
    try {
      // Save embedded image assets into IndexedDB BEFORE loading the document
      // so ImageNode and SlideThumbnail immediately find every asset.
      if (doc.assets && doc.assets.length > 0) {
        for (const asset of doc.assets) {
          const blob = await dataUrlToBlob(asset.dataUrl);
          await saveImageAsset(blob, asset.mimeType, asset.id);
        }
      }
      useHistoryStore.getState().resetAllHistory();
      useDocumentStore.getState().loadDocument({
        project: doc.project,
        slides: doc.slides,
      });
      const firstSlide = doc.slides[0];
      if (firstSlide) {
        ensureReadableInkForSlide(firstSlide.background.color);
      }
      await saveFullDocument({ project: doc.project, slides: doc.slides });
      useDocumentStore.getState().markSaved(doc.project.slideIds, true);
      readyToSaveRef.current = true;
      setStatus('saved');
      setErrorMessage(null);
      return true;
    } catch {
      setStatus('error');
      setErrorMessage('Opened as a copy, but could not save it to this device.');
      return false;
    }
  }, []);

  const switchToProject = useCallback(
    async (projectId: string): Promise<boolean> => {
      await flushNow();
      const result = await loadProjectDocumentById(projectId);
      if (result.status !== 'ok') return false;
      useHistoryStore.getState().resetAllHistory();
      useDocumentStore.getState().loadDocument(result.document);
      const firstSlide = result.document.slides[0];
      if (firstSlide) {
        ensureReadableInkForSlide(firstSlide.background.color);
      }
      setStatus(isReadOnlyRef.current ? 'readonly' : 'saved');
      return true;
    },
    [flushNow],
  );

  const createNewProject = useCallback(async (boardType: BoardType = 'pages'): Promise<void> => {
    if (isReadOnlyRef.current) return;
    await flushNow();
    const title =
      boardType === 'wireframe'
        ? 'Untitled wireframe'
        : boardType === 'canvas'
          ? 'Untitled canvas'
          : 'Untitled lesson';
    const doc = createDefaultProject(title, boardType);
    useHistoryStore.getState().resetAllHistory();
    useDocumentStore.getState().loadDocument(doc);
    await saveFullDocument(doc);
    useDocumentStore.getState().markSaved(doc.project.slideIds, true);
    setStatus('saved');
  }, [flushNow]);

  const duplicateCurrentProject = useCallback(async (): Promise<void> => {
    if (isReadOnlyRef.current) return;
    await flushNow();
    const state = useDocumentStore.getState();
    const slides = state.project.slideIds
      .map((id) => state.slidesById[id])
      .filter((s) => s !== undefined);
    const cloned = cloneAsNewProjectCopy({ project: state.project, slides });
    await saveFullDocument(cloned);
  }, [flushNow]);

  const deleteProjectById = useCallback(
    async (projectId: string): Promise<void> => {
      if (isReadOnlyRef.current) return;
      const currentId = useDocumentStore.getState().project.id;
      await deleteStoredProject(projectId);
      if (projectId === currentId) {
        const remaining = await listAllProjectSummaries();
        const next = remaining[0];
        if (next) {
          await switchToProject(next.id);
        } else {
          await createNewProject();
        }
      }
    },
    [createNewProject, switchToProject],
  );

  return {
    status,
    errorMessage,
    readOnly: status === 'readonly' || status === 'corrupted',
    downloadBackup,
    openBackupCopy,
    switchToProject,
    createNewProject,
    duplicateCurrentProject,
    deleteProjectById,
    flushNow,
  };
}
