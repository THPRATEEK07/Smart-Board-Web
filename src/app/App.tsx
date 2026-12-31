import { useCallback, useState } from 'react';
import { redoCurrentSlide, undoCurrentSlide } from '../core/history/historyStore';
import { readBackupFile } from '../core/persistence/backup';
import { useAutosave } from '../core/persistence/useAutosave';
import { useDocumentStore, useToolStore, type DeletedSlideInfo } from '../core/store';
import { useImageDropAndPaste } from '../features/images/useImageDropAndPaste';
import { usePresentationKeys } from '../features/present/usePresentationKeys';
import { usePresentationMode } from '../features/present/usePresentationMode';
import { PagesSidebar } from '../features/slides/PagesSidebar';
import { FloatingControlBar } from '../features/tools/FloatingControlBar';
import { PropertiesPanel } from '../features/tools/PropertiesPanel';
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts';
import { useLayoutMode } from '../shared/hooks/useLayoutMode';
import { Sheet, type ToastTone } from '../shared/ui';
import { cn } from '../shared/utils/cn';
import { AppNotifications } from './AppNotifications';
import { SlideBoard } from './SlideBoard';
import { StatusBanner } from './StatusBanner';
import { TopBar } from './TopBar';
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
    onStylusAutoEnabled: () => {
      setDeletedInfo(null);
      setNotice({
        message: 'Stylus detected — finger now scrolls the board.',
        tone: 'info',
      });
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

  const handleImageFile = useCallback(
    async (file: File) => {
      setOptionsSheetOpen(false);
      setPagesSheetOpen(false);
      setDeletedInfo(null);
      const res = await actions.handleAddImageFile(file);
      if (!res.ok) {
        setNotice({ message: res.error, tone: 'danger' });
      }
    },
    [actions],
  );

  const imageDrop = useImageDropAndPaste({
    readOnly,
    onImageFile: (file) => void handleImageFile(file),
    onCopyBoardSelection: actions.selection.copySelected,
    onPasteBoardSelection: actions.selection.pasteClipboard,
    onMessage: (message, tone) => {
      setDeletedInfo(null);
      setNotice({ message, tone });
    },
  });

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
    onDuplicate: readOnly ? undefined : actions.selection.duplicateSelected,
    onDeleteSelection: readOnly ? undefined : actions.selection.deleteSelected,
    onGroup: readOnly ? undefined : actions.selection.groupSelected,
    onUngroup: readOnly ? undefined : actions.selection.ungroupSelected,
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
        <TopBar
          isPhone={isPhone}
          activeSlideId={activeSlideId}
          readOnly={readOnly}
          saveStatus={autosave.status}
          onDownloadBackup={autosave.downloadBackup}
          onOpenPages={() => setPagesSheetOpen(true)}
          onOpenOptions={() => setOptionsSheetOpen(true)}
          onEnterPresent={() => {
            setPagesSheetOpen(false);
            setOptionsSheetOpen(false);
            void presentation.enter();
            setFitVersion((v) => v + 1);
          }}
        />
      ) : null}

      {!presentation.isPresenting ? (
        <StatusBanner status={autosave.status} onDownloadBackup={autosave.downloadBackup} />
      ) : null}

      <main
        className="relative min-h-0 flex-1 overflow-hidden"
        onDragOver={imageDrop.handleDragOver}
        onDragLeave={imageDrop.handleDragLeave}
        onDrop={imageDrop.handleDrop}
      >
        <SlideBoard
          slide={activeSlide}
          compact={isPhone}
          fitVersion={fitVersion}
          showZoomControls={!presentation.isPresenting}
          readOnly={readOnly}
          onResetPanels={() => {
            setPagesSheetOpen(false);
            setOptionsSheetOpen(false);
            setFitVersion((v) => v + 1);
          }}
          actions={actions}
        />
        {imageDrop.isDraggingOver ? (
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-accent-soft/75">
            <p className="rounded-lg border-2 border-dashed border-accent bg-surface px-6 py-4 text-lg font-bold text-accent shadow-md">
              Drop image to add it to this page
            </p>
          </div>
        ) : null}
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
        onPaste={actions.selection.pasteClipboard}
        onAddShape={actions.handleAddShape}
        onStartPolygon={actions.handleStartPolygon}
        onAddImageFile={(file) => void handleImageFile(file)}
        onPasteImage={() => void imageDrop.pasteFromClipboardButton()}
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
          onSaveCopy={() => void autosave.downloadBackup()}
          onOpenCopyFile={(file) => void handleOpenCopyFile(file)}
          onAddImageFile={(file) => void handleImageFile(file)}
          onPasteImage={() => void imageDrop.pasteFromClipboardButton()}
        />
      </Sheet>

      <AppNotifications
        deletedInfo={deletedInfo}
        notice={notice}
        readOnly={readOnly}
        onUndoDelete={restoreDeletedSlide}
        onDismissDeleted={() => setDeletedInfo(null)}
        onDismissNotice={() => setNotice(null)}
      />
    </div>
  );
}
