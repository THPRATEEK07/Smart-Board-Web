import { useCallback, useEffect, useRef, useState } from 'react';
import { useDocumentStore, useToolStore } from '../store';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../../shared/tokens/contrast';
import {
  downloadBackupFile,
  loadLatestProjectDocument,
  requestPersistentStorage,
  saveDirtyProjectChanges,
  saveFullDocument,
} from './db';
import { acquireTabLock } from './tabLock';

export type SaveStatus =
  'loading' | 'saved' | 'saving' | 'error' | 'corrupted' | 'readonly';

const AUTOSAVE_DEBOUNCE_MS = 1000;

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

  useEffect(() => {
    let cancelled = false;
    let initialized = false;

    const initStorage = async () => {
      if (initialized) return;
      initialized = true;
      void requestPersistentStorage();

      try {
        const result = await loadLatestProjectDocument();
        if (cancelled) return;

        if (result.status === 'corrupted') {
          corruptedDataRef.current = result.rawData;
          readyToSaveRef.current = false;
          setStatus('corrupted');
          setErrorMessage(result.message);
          return;
        }

        if (result.status === 'ok') {
          useDocumentStore.getState().loadDocument(result.document);
          const firstSlide = result.document.slides[0];
          if (firstSlide) {
            const toolState = useToolStore.getState();
            if (
              getContrastRatio(toolState.color, firstSlide.background.color) <
              MIN_VISIBLE_CONTRAST_RATIO
            ) {
              toolState.setColor(getReadableDefaultInk(firstSlide.background.color));
            }
          }
        } else if (!isReadOnlyRef.current) {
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
        if (cancelled) return;
        readyToSaveRef.current = true;
        setStatus('error');
        setErrorMessage('Could not read saved work from this device.');
      }
    };

    const lockHandle = acquireTabLock((lockStatus) => {
      if (cancelled) return;
      if (lockStatus === 'readonly') {
        isReadOnlyRef.current = true;
        setStatus('readonly');
      } else {
        isReadOnlyRef.current = false;
      }
      void initStorage();
    });

    return () => {
      cancelled = true;
      lockHandle.release();
    };
  }, [flushNow]);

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

  const downloadBackup = useCallback(() => {
    if (corruptedDataRef.current !== null) {
      downloadBackupFile(corruptedDataRef.current, 'smartboard-recovery.json');
      return;
    }
    const state = useDocumentStore.getState();
    const slides = state.project.slideIds
      .map((id) => state.slidesById[id])
      .filter((slide) => slide !== undefined);
    const safeName = state.project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    downloadBackupFile(
      { project: state.project, slides },
      `${safeName || 'smartboard'}-backup.json`,
    );
  }, []);

  return {
    status,
    errorMessage,
    readOnly: status === 'readonly' || status === 'corrupted',
    downloadBackup,
    flushNow,
  };
}
