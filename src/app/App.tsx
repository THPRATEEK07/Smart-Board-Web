import { Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BoardStage } from '../core/canvas/BoardStage';
import { doesStrokeHitPoint } from '../core/canvas/strokeGeometry';
import { StrokeShape } from '../core/canvas/StrokeShape';
import { useLiveDrawing } from '../core/canvas/useLiveDrawing';
import {
  commitSlideElementsChange,
  recordElementsSnapshotEntry,
  redoCurrentSlide,
  undoCurrentSlide,
} from '../core/history/historyStore';
import { assertNever, type BoardElement, type Stroke } from '../core/model';
import { SaveStatusIndicator } from '../core/persistence/SaveStatus';
import { useAutosave } from '../core/persistence/useAutosave';
import { useDocumentStore, useToolStore, type DeletedSlideInfo } from '../core/store';
import { PresentationBar } from '../features/present/PresentationBar';
import { usePresentationMode } from '../features/present/usePresentationMode';
import { PagesSidebar } from '../features/slides/PagesSidebar';
import { PropertiesPanel } from '../features/tools/PropertiesPanel';
import { ToolRail } from '../features/tools/ToolRail';
import { UndoRedoButtons } from '../features/tools/UndoRedoButtons';
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts';
import { useLayoutMode } from '../shared/hooks/useLayoutMode';
import {
  getContrastRatio,
  getReadableDefaultInk,
  MIN_VISIBLE_CONTRAST_RATIO,
} from '../shared/tokens/contrast';
import { DEFAULT_BACKGROUND_COLOR } from '../shared/tokens/palette';
import { Button, Toast } from '../shared/ui';
import { AppShell } from './AppShell';
import { ProjectTitleInput } from './ProjectTitleInput';

export function App() {
  const layout = useLayoutMode();
  const slideIds = useDocumentStore((state) => state.project.slideIds);
  const slidesById = useDocumentStore((state) => state.slidesById);
  const activeSlideId = useDocumentStore((state) => state.activeSlideId);
  const activeSlide = slidesById[activeSlideId];
  const setActiveSlide = useDocumentStore((state) => state.setActiveSlide);
  const deleteSlide = useDocumentStore((state) => state.deleteSlide);
  const restoreDeletedSlide = useDocumentStore((state) => state.restoreDeletedSlide);
  const setActiveTool = useToolStore((state) => state.setActiveTool);

  const autosave = useAutosave();
  const readOnly = autosave.readOnly;
  const presentation = usePresentationMode();

  const [resetSignal, setResetSignal] = useState(0);
  const [fitVersion, setFitVersion] = useState(0);
  const [pagesSheetOpen, setPagesSheetOpen] = useState(false);
  const [deletedInfo, setDeletedInfo] = useState<DeletedSlideInfo | null>(null);

  const currentIndex = Math.max(0, slideIds.indexOf(activeSlideId));

  // Batch multiple erased strokes in a single drag into one undo step.
  const eraseSnapshotRef = useRef<{ slideId: string; before: BoardElement[] } | null>(
    null,
  );

  const navigateByDelta = useCallback(
    (delta: number) => {
      const nextIndex = currentIndex + delta;
      const nextId = slideIds[nextIndex];
      if (!nextId) return;
      const nextSlide = slidesById[nextId];
      if (!nextSlide) return;
      setActiveSlide(nextId);
      const toolState = useToolStore.getState();
      if (
        getContrastRatio(toolState.color, nextSlide.background.color) <
        MIN_VISIBLE_CONTRAST_RATIO
      ) {
        toolState.setColor(getReadableDefaultInk(nextSlide.background.color));
      }
    },
    [currentIndex, setActiveSlide, slideIds, slidesById],
  );

  // PageUp/PageDown/Arrows for presentation clickers & Escape to exit.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        ['input', 'textarea'].includes(event.target.tagName.toLowerCase())
      ) {
        return;
      }
      if (event.key === 'Escape' && presentation.isPresenting) {
        void presentation.exit();
        setFitVersion((v) => v + 1);
      } else if (
        event.key === 'PageDown' ||
        (presentation.isPresenting && event.key === 'ArrowRight')
      ) {
        event.preventDefault();
        navigateByDelta(1);
      } else if (
        event.key === 'PageUp' ||
        (presentation.isPresenting && event.key === 'ArrowLeft')
      ) {
        event.preventDefault();
        navigateByDelta(-1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigateByDelta, presentation]);

  const handleEnterPresent = () => {
    setPagesSheetOpen(false);
    void presentation.enter();
    setFitVersion((v) => v + 1);
  };

  const handleExitPresent = () => {
    void presentation.exit();
    setFitVersion((v) => v + 1);
  };

  const handleCommitStroke = useCallback(
    (stroke: Stroke) => {
      if (readOnly) return;
      commitSlideElementsChange(activeSlideId, (draft) => {
        draft.push(stroke);
      });
    },
    [activeSlideId, readOnly],
  );

  const handleEraseAtPoint = useCallback(
    (slidePoint: { x: number; y: number }) => {
      if (readOnly) return;
      const slide = useDocumentStore.getState().slidesById[activeSlideId];
      if (!slide) return;

      const hitIds = slide.elements
        .filter((el) => el.type === 'stroke' && doesStrokeHitPoint(el, slidePoint))
        .map((el) => el.id);
      if (hitIds.length === 0) return;

      if (
        !eraseSnapshotRef.current ||
        eraseSnapshotRef.current.slideId !== activeSlideId
      ) {
        eraseSnapshotRef.current = { slideId: activeSlideId, before: slide.elements };
      }
      const hitSet = new Set(hitIds);
      const nextElements = slide.elements.filter((el) => !hitSet.has(el.id));
      useDocumentStore.getState().replaceSlideElements(activeSlideId, nextElements);
    },
    [activeSlideId, readOnly],
  );

  const handleEraseEnd = useCallback(() => {
    const snap = eraseSnapshotRef.current;
    eraseSnapshotRef.current = null;
    if (!snap) return;
    const after = useDocumentStore.getState().slidesById[snap.slideId]?.elements;
    if (!after || after.length === snap.before.length) return;
    recordElementsSnapshotEntry(snap.slideId, snap.before, after);
  }, []);

  const handleDeleteSlide = useCallback(
    (slideId: string) => {
      if (readOnly) return;
      const removed = deleteSlide(slideId);
      if (removed) {
        setDeletedInfo(removed);
        if (layout !== 'desktop') {
          setPagesSheetOpen(false);
        }
      }
    },
    [deleteSlide, layout, readOnly],
  );

  const handleUndoDeleteSlide = useCallback(() => {
    if (!deletedInfo || readOnly) return;
    restoreDeletedSlide(deletedInfo);
    setDeletedInfo(null);
  }, [deletedInfo, readOnly, restoreDeletedSlide]);

  const drawing = useLiveDrawing({
    backgroundColor: activeSlide?.background.color ?? DEFAULT_BACKGROUND_COLOR,
    readOnly,
    onCommitStroke: handleCommitStroke,
    onEraseAtPoint: handleEraseAtPoint,
    onEraseEnd: handleEraseEnd,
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
    <BoardStage
      slide={activeSlide}
      compact={layout === 'phone'}
      fitVersion={fitVersion}
      showZoomControls={!presentation.isPresenting}
      onResetPanels={() => {
        setPagesSheetOpen(false);
        setResetSignal((count) => count + 1);
      }}
      liveLayerRef={drawing.liveLayerRef}
      onStagePointerDown={drawing.handlePointerDown}
      onStagePointerMove={drawing.handlePointerMove}
      onStagePointerUp={drawing.handlePointerUp}
      onStagePointerCancel={drawing.handlePointerCancel}
      committedChildren={activeSlide.elements.map((element) => {
        switch (element.type) {
          case 'stroke':
            return (
              <StrokeShape
                key={element.id}
                stroke={element}
                backgroundColor={activeSlide.background.color}
              />
            );
          default:
            return assertNever(element.type);
        }
      })}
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
          currentIndex={currentIndex}
          totalPages={slideIds.length}
          readOnly={readOnly}
          onPrev={() => navigateByDelta(-1)}
          onNext={() => navigateByDelta(1)}
          onExit={handleExitPresent}
        />
      </div>
    );
  }

  const statusBanner =
    autosave.status === 'readonly' ? (
      <div
        role="status"
        data-testid="readonly-banner"
        className="flex shrink-0 items-center justify-center border-b border-warning bg-warning-soft px-4 py-2 text-center text-sm font-bold text-warning"
      >
        This board is open in another tab. This tab is view only so nothing gets
        overwritten.
      </div>
    ) : autosave.status === 'corrupted' ? (
      <div
        role="alert"
        className="flex shrink-0 flex-wrap items-center justify-center gap-3 border-b border-danger bg-danger-soft px-4 py-2 text-center text-sm font-bold text-danger"
      >
        <span>
          Could not read saved work safely. We did not overwrite it. Save a copy before
          making changes.
        </span>
        <Button
          variant="secondary"
          onClick={autosave.downloadBackup}
          className="px-3 text-sm"
        >
          Save a copy
        </Button>
      </div>
    ) : null;

  return (
    <>
      <AppShell
        key={resetSignal}
        layout={layout}
        pagesSheetOpen={pagesSheetOpen}
        onPagesSheetOpenChange={setPagesSheetOpen}
        statusBanner={statusBanner}
        topBarLeft={
          <div className="flex min-w-0 items-center gap-2">
            {layout !== 'phone' ? <ProjectTitleInput readOnly={readOnly} /> : null}
            <UndoRedoButtons
              slideId={activeSlideId}
              compact={layout === 'phone'}
              readOnly={readOnly}
            />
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
              onClick={handleEnterPresent}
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
            onDeleteSlide={handleDeleteSlide}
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
          />
        }
        board={boardNode}
      />

      {deletedInfo ? (
        <Toast
          message="Page deleted."
          actionLabel="Undo"
          onAction={handleUndoDeleteSlide}
          onDismiss={() => setDeletedInfo(null)}
        />
      ) : null}
    </>
  );
}
