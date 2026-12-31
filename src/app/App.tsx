import { Play } from 'lucide-react';
import { useCallback, useState } from 'react';
import { redoCurrentSlide, undoCurrentSlide } from '../core/history/historyStore';
import { readBackupFile } from '../core/persistence/backup';
import { SaveStatusIndicator } from '../core/persistence/SaveStatus';
import { useAutosave } from '../core/persistence/useAutosave';
import { useDocumentStore, useToolStore, type DeletedSlideInfo } from '../core/store';
import { PresentationBar } from '../features/present/PresentationBar';
import { usePresentationKeys } from '../features/present/usePresentationKeys';
import { usePresentationMode } from '../features/present/usePresentationMode';
import { PagesSidebar } from '../features/slides/PagesSidebar';
import { PropertiesPanel } from '../features/tools/PropertiesPanel';
import { ToolRail } from '../features/tools/ToolRail';
import { UndoRedoButtons } from '../features/tools/UndoRedoButtons';
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts';
import { useLayoutMode } from '../shared/hooks/useLayoutMode';
import { Button, Toast, type ToastTone } from '../shared/ui';
import { AppShell } from './AppShell';
import { ProjectTitleInput } from './ProjectTitleInput';
import { SlideBoard } from './SlideBoard';
import { StatusBanner } from './StatusBanner';
import { useBoardActions } from './useBoardActions';

interface NoticeState {
  message: string;
  tone: ToastTone;
}

export function App() {
  const layout = useLayoutMode();
  const activeSlideId = useDocumentStore((state) => state.activeSlideId);
  const activeSlide = useDocumentStore((state) => state.slidesById[activeSlideId]);
  const restoreDeletedSlide = useDocumentStore((state) => state.restoreDeletedSlide);
  const setActiveTool = useToolStore((state) => state.setActiveTool);

  const autosave = useAutosave();
  const readOnly = autosave.readOnly;
  const presentation = usePresentationMode();

  const [resetSignal, setResetSignal] = useState(0);
  const [fitVersion, setFitVersion] = useState(0);
  const [pagesSheetOpen, setPagesSheetOpen] = useState(false);
  const [propsSheetOpen, setPropsSheetOpen] = useState(false);
  const [deletedInfo, setDeletedInfo] = useState<DeletedSlideInfo | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const actions = useBoardActions({
    activeSlideId,
    backgroundColor: activeSlide?.background.color,
    readOnly,
    onSlideDeleted: (removed) => {
      setNotice(null);
      setDeletedInfo(removed);
      if (layout !== 'desktop') setPagesSheetOpen(false);
    },
  });

  const handleOpenCopyFile = useCallback(
    async (file: File) => {
      // Close phone/tablet Options sheet so the toast announcement is never aria-hidden.
      setPropsSheetOpen(false);
      setPagesSheetOpen(false);
      setDeletedInfo(null);

      const result = await readBackupFile(file);
      if (!result.ok) {
        setNotice({ message: result.error, tone: 'danger' });
        return;
      }
      const saved = await autosave.openBackupCopy(result.data);
      setFitVersion((v) => v + 1);
      setNotice(
        saved
          ? { message: 'Opened backup as a new copy.', tone: 'success' }
          : {
              message: 'Opened backup as a new copy, but could not save it yet.',
              tone: 'warning',
            },
      );
    },
    [autosave],
  );

  const handleExitPresentation = useCallback(() => {
    void presentation.exit();
    setFitVersion((v) => v + 1);
  }, [presentation]);

  usePresentationKeys({
    isPresenting: presentation.isPresenting,
    onExit: handleExitPresentation,
    onPrev: () => actions.navigateByDelta(-1),
    onNext: () => actions.navigateByDelta(1),
  });

  useKeyboardShortcuts({
    onSelectTool: (tool) => {
      if (readOnly && tool !== 'hand') return;
      setActiveTool(tool);
    },
    onUndo: readOnly ? undefined : () => undoCurrentSlide(activeSlideId),
    onRedo: readOnly ? undefined : () => redoCurrentSlide(activeSlideId),
  });

  if (!activeSlide) {
    return (
      <main className="flex h-dvh items-center justify-center bg-canvas-surround p-6 text-ink">
        <p className="text-lg">No page is open.</p>
      </main>
    );
  }

  const boardNode = (
    <SlideBoard
      slide={activeSlide}
      compact={layout === 'phone'}
      fitVersion={fitVersion}
      showZoomControls={!presentation.isPresenting}
      onResetPanels={() => {
        setPagesSheetOpen(false);
        setPropsSheetOpen(false);
        setResetSignal((count) => count + 1);
      }}
      drawing={actions.drawing}
    />
  );

  if (presentation.isPresenting) {
    return (
      <div
        data-testid="presentation-mode"
        className="fixed inset-0 h-dvh w-full overflow-hidden bg-canvas-surround"
      >
        {boardNode}
        <PresentationBar
          currentIndex={actions.currentIndex}
          totalPages={actions.totalPages}
          readOnly={readOnly}
          onPrev={() => actions.navigateByDelta(-1)}
          onNext={() => actions.navigateByDelta(1)}
          onExit={handleExitPresentation}
        />
      </div>
    );
  }

  return (
    <>
      <AppShell
        key={resetSignal}
        layout={layout}
        pagesSheetOpen={pagesSheetOpen}
        onPagesSheetOpenChange={setPagesSheetOpen}
        propertiesSheetOpen={propsSheetOpen}
        onPropertiesSheetOpenChange={setPropsSheetOpen}
        statusBanner={
          <StatusBanner status={autosave.status} onDownloadBackup={autosave.downloadBackup} />
        }
        topBarLeft={
          <div className="flex min-w-0 items-center gap-2">
            {layout !== 'phone' ? <ProjectTitleInput readOnly={readOnly} /> : null}
            <UndoRedoButtons slideId={activeSlideId} compact={layout === 'phone'} readOnly={readOnly} />
          </div>
        }
        topBarRight={
          <div className="flex items-center gap-2">
            <SaveStatusIndicator
              status={autosave.status}
              compact={layout === 'phone'}
              onDownloadBackup={autosave.downloadBackup}
            />
            <Button
              variant="primary"
              aria-label="Present"
              onClick={() => {
                setPagesSheetOpen(false);
                setPropsSheetOpen(false);
                void presentation.enter();
                setFitVersion((v) => v + 1);
              }}
              className="px-3"
            >
              <Play className="h-5 w-5" aria-hidden="true" />
              {layout === 'phone' ? null : <span>Present</span>}
            </Button>
          </div>
        }
        pagesPanel={
          <PagesSidebar
            readOnly={readOnly}
            onSelectSlide={() => {
              if (layout !== 'desktop') setPagesSheetOpen(false);
            }}
            onDeleteSlide={actions.handleDeleteSlide}
          />
        }
        toolbar={
          <ToolRail
            orientation={layout === 'phone' ? 'horizontal' : 'vertical'}
            readOnly={readOnly}
          />
        }
        propertiesPanel={
          <PropertiesPanel
            slideId={activeSlideId}
            backgroundColor={activeSlide.background.color}
            elementCount={activeSlide.elements.length}
            readOnly={readOnly}
            onSaveCopy={autosave.downloadBackup}
            onOpenCopyFile={(file) => void handleOpenCopyFile(file)}
          />
        }
        board={boardNode}
      />

      {deletedInfo ? (
        <Toast
          message="Page deleted."
          actionLabel="Undo"
          onAction={() => {
            if (!readOnly) restoreDeletedSlide(deletedInfo);
            setDeletedInfo(null);
          }}
          onDismiss={() => setDeletedInfo(null)}
        />
      ) : notice ? (
        <Toast
          message={notice.message}
          tone={notice.tone}
          onDismiss={() => setNotice(null)}
        />
      ) : null}
    </>
  );
}
