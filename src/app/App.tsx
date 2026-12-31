import { Menu, Play } from 'lucide-react';
import { useCallback, useState } from 'react';
import { redoCurrentSlide, undoCurrentSlide } from '../core/history/historyStore';
import { readBackupFile } from '../core/persistence/backup';
import { SaveStatusIndicator } from '../core/persistence/SaveStatus';
import { useAutosave } from '../core/persistence/useAutosave';
import { useDocumentStore, useToolStore, type DeletedSlideInfo } from '../core/store';
import { usePresentationKeys } from '../features/present/usePresentationKeys';
import { usePresentationMode } from '../features/present/usePresentationMode';
import { PagesSidebar } from '../features/slides/PagesSidebar';
import { FloatingControlBar } from '../features/tools/FloatingControlBar';
import { PropertiesPanel } from '../features/tools/PropertiesPanel';
import { UndoRedoButtons } from '../features/tools/UndoRedoButtons';
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts';
import { useLayoutMode } from '../shared/hooks/useLayoutMode';
import { Button, Sheet, Toast, type ToastTone } from '../shared/ui';
import { cn } from '../shared/utils/cn';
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
  const isPhone = layout === 'phone';
  const activeSlideId = useDocumentStore((state) => state.activeSlideId);
  const activeSlide = useDocumentStore((state) => state.slidesById[activeSlideId]);
  const restoreDeletedSlide = useDocumentStore((state) => state.restoreDeletedSlide);
  const setActiveTool = useToolStore((state) => state.setActiveTool);

  const autosave = useAutosave();
  const readOnly = autosave.readOnly;
  const presentation = usePresentationMode();

  const [fitVersion, setFitVersion] = useState(0);
  const [pagesSheetOpen, setPagesSheetOpen] = useState(false);
  const [optionsSheetOpen, setOptionsSheetOpen] = useState(false);
  const [deletedInfo, setDeletedInfo] = useState<DeletedSlideInfo | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const actions = useBoardActions({
    activeSlideId,
    backgroundColor: activeSlide?.background.color,
    readOnly,
    onSlideDeleted: (removed) => {
      setNotice(null);
      setDeletedInfo(removed);
      setPagesSheetOpen(false);
    },
  });

  const handleOpenCopyFile = useCallback(
    async (file: File) => {
      setOptionsSheetOpen(false);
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

  return (
    <div
      data-layout={layout}
      data-testid={presentation.isPresenting ? 'presentation-mode' : undefined}
      className={cn(
        'flex h-dvh w-full flex-col overflow-hidden bg-canvas-surround text-ink',
        presentation.isPresenting && 'fixed inset-0',
      )}
    >
      {!presentation.isPresenting ? (
        <header
          className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 pt-[env(safe-area-inset-top)]"
          style={{ zIndex: 'var(--sb-z-topbar)' }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {isPhone ? (
              <>
                <Button
                  variant="ghost"
                  aria-label="Pages"
                  onClick={() => setPagesSheetOpen(true)}
                  className="px-3"
                >
                  <span>Pages</span>
                </Button>
                <UndoRedoButtons slideId={activeSlideId} compact readOnly={readOnly} />
              </>
            ) : (
              <ProjectTitleInput readOnly={readOnly} />
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <SaveStatusIndicator
              status={autosave.status}
              compact={isPhone}
              onDownloadBackup={autosave.downloadBackup}
            />
            <Button
              variant="primary"
              aria-label="Present"
              onClick={() => {
                setPagesSheetOpen(false);
                setOptionsSheetOpen(false);
                void presentation.enter();
                setFitVersion((v) => v + 1);
              }}
              className="px-3"
            >
              <Play className="h-5 w-5" aria-hidden="true" />
              {isPhone ? null : <span>Present</span>}
            </Button>
            {!isPhone ? (
              <Button
                variant="ghost"
                aria-label="Options"
                onClick={() => setOptionsSheetOpen(true)}
                className="px-3"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
                <span>Options</span>
              </Button>
            ) : null}
          </div>
        </header>
      ) : null}

      {!presentation.isPresenting ? (
        <StatusBanner status={autosave.status} onDownloadBackup={autosave.downloadBackup} />
      ) : null}

      <main className="relative min-h-0 flex-1 overflow-hidden">
        <SlideBoard
          slide={activeSlide}
          compact={isPhone}
          fitVersion={fitVersion}
          showZoomControls={!presentation.isPresenting}
          onResetPanels={() => {
            setPagesSheetOpen(false);
            setOptionsSheetOpen(false);
            setFitVersion((v) => v + 1);
          }}
          drawing={actions.drawing}
        />
      </main>

      <FloatingControlBar
        slideId={activeSlideId}
        backgroundColor={activeSlide.background.color}
        elementCount={activeSlide.elements.length}
        currentIndex={actions.currentIndex}
        totalPages={actions.totalPages}
        isPhone={isPhone}
        isPresenting={presentation.isPresenting}
        readOnly={readOnly}
        onOpenPages={() => setPagesSheetOpen(true)}
        onPrevPage={() => actions.navigateByDelta(-1)}
        onNextPage={() => actions.navigateByDelta(1)}
        onOpenMore={() => setOptionsSheetOpen(true)}
        onExitPresent={handleExitPresentation}
      />

      <Sheet
        open={pagesSheetOpen}
        onOpenChange={setPagesSheetOpen}
        title="Pages"
        side={isPhone ? 'bottom' : 'left'}
      >
        <PagesSidebar
          readOnly={readOnly}
          onSelectSlide={() => setPagesSheetOpen(false)}
          onDeleteSlide={actions.handleDeleteSlide}
        />
      </Sheet>

      <Sheet
        open={optionsSheetOpen}
        onOpenChange={setOptionsSheetOpen}
        title="Options"
        side={isPhone ? 'bottom' : 'right'}
      >
        <PropertiesPanel
          slideId={activeSlideId}
          backgroundColor={activeSlide.background.color}
          elementCount={activeSlide.elements.length}
          readOnly={readOnly}
          onSaveCopy={autosave.downloadBackup}
          onOpenCopyFile={(file) => void handleOpenCopyFile(file)}
        />
      </Sheet>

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
    </div>
  );
}
