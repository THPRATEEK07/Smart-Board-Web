import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { screenToSlide } from '../core/canvas/coordinates';
import { getEffectiveTextSize, getZoomCompensatedSize } from '../core/canvas/zoomSizing';
import { computeAllElementsBounds } from '../core/canvas/viewportCulling';
import { getSelectionBounds } from '../features/selection/selectionGeometry';
import { commitSlideElementsChange, redoCurrentSlide, undoCurrentSlide } from '../core/history/historyStore';
import type { BoardImageElement, TextElement } from '../core/model';
import { saveImageAsset } from '../core/persistence/assets';
import { readBackupFile } from '../core/persistence/backup';
import { useAutosave } from '../core/persistence/useAutosave';
import { useDocumentStore, useToolStore, useViewportStore, type DeletedSlideInfo } from '../core/store';
import { HelpDialog } from '../features/help/HelpDialog';
import { PwaUpdateBanner } from '../features/help/PwaUpdateBanner';
import { WelcomeTip } from '../features/help/WelcomeTip';
import { useImageDropAndPaste } from '../features/images/useImageDropAndPaste';
import { processImageFile } from '../features/images/imageProcessor';
import { ExportDialog } from '../features/export/ExportDialog';
import { importPdfToSlides, type PdfImportProgress } from '../features/pdf/pdfImporter';
import { usePresentationKeys } from '../features/present/usePresentationKeys';
import { usePresentationMode } from '../features/present/usePresentationMode';
import { ProjectsDialog } from '../features/projects/ProjectsDialog';
import { SearchPanel, type InsertedImageMeta } from '../features/search/SearchPanel';
import { measureTextElementBounds } from '../features/text/measureTextBounds';
import { PagesSidebar } from '../features/slides/PagesSidebar';
import { FloatingControlBar } from '../features/tools/FloatingControlBar';
import { LandscapeToolStrip } from '../features/tools/LandscapeToolStrip';
import { PropertiesPanel } from '../features/tools/PropertiesPanel';
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts';
import { useViewportLayout } from '../shared/hooks/useLayoutMode';
import { Button, Dialog, Sheet, type ToastTone } from '../shared/ui';
import { cn } from '../shared/utils/cn';
import { createId } from '../shared/utils/id';

const LazyMathsDialog = lazy(() => import('../features/math/MathsDialog'));
const LazyWireframeWorkspace = lazy(() => import('../features/wireframe/WireframeWorkspace'));
import { AppNotifications } from './AppNotifications';
import { SlideBoard } from './SlideBoard';
import { StatusBanner } from './StatusBanner';
import { TopBar } from './TopBar';
import { useBoardActions } from './useBoardActions';

interface NoticeState {
  message: string;
  tone: ToastTone;
}

function LandscapeZoomProperties(props: React.ComponentProps<typeof PropertiesPanel>) {
  const zoomScale = useViewportStore((state) => state.scale);
  return <PropertiesPanel {...props} zoomPercent={Math.round(zoomScale * 100)} />;
}

export function App() {
  const { mode: layout, isPhone, isLandscapePhone } = useViewportLayout();
  const activeSlideId = useDocumentStore((state) => state.activeSlideId);
  const projectId = useDocumentStore((state) => state.project.id);
  const projectName = useDocumentStore((state) => state.project.name);
  const boardType = useDocumentStore((state) => state.project.boardType ?? 'pages');
  const isCanvas = boardType === 'canvas';
  const slideIds = useDocumentStore((state) => state.project.slideIds);
  const slidesById = useDocumentStore((state) => state.slidesById);
  const activeSlide = slidesById[activeSlideId];
  const insertSlides = useDocumentStore((state) => state.insertSlides);
  const restoreDeletedSlide = useDocumentStore((state) => state.restoreDeletedSlide);
  const setActiveTool = useToolStore((state) => state.setActiveTool);

  const autosave = useAutosave();
  const readOnly = autosave.readOnly;
  const presentation = usePresentationMode();

  const [fitVersion, setFitVersion] = useState(0);
  const [pagesSheetOpen, setPagesSheetOpen] = useState(false);
  const [optionsSheetOpen, setOptionsSheetOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mathsOpen, setMathsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [buttonSize, setButtonSize] = useState<'normal' | 'large'>(() => {
    try {
      return window.localStorage.getItem('sb_button_size') === 'large' ? 'large' : 'normal';
    } catch {
      return 'normal';
    }
  });
  const [pdfProgress, setPdfProgress] = useState<PdfImportProgress | null>(null);

  useEffect(() => {
    document.documentElement.dataset.buttonSize = buttonSize;
    try {
      window.localStorage.setItem('sb_button_size', buttonSize);
    } catch {
      // Ignore restricted storage
    }
  }, [buttonSize]);
  const pdfAbortRef = useRef<AbortController | null>(null);
  const [deletedInfo, setDeletedInfo] = useState<DeletedSlideInfo | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const actions = useBoardActions({
    activeSlideId,
    backgroundColor: activeSlide?.background.color,
    isCanvas,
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

  const handleImportPdfFile = useCallback(
    async (file: File) => {
      if (readOnly) return;
      setPagesSheetOpen(false);
      setOptionsSheetOpen(false);
      setDeletedInfo(null);
      const controller = new AbortController();
      pdfAbortRef.current = controller;
      setPdfProgress({ currentPage: 1, totalPages: 1 });
      const result = await importPdfToSlides(file, {
        signal: controller.signal,
        onProgress: setPdfProgress,
      });
      pdfAbortRef.current = null;
      setPdfProgress(null);
      if (!result.ok) {
        setNotice({
          message: result.error,
          tone: result.cancelled ? 'info' : 'danger',
        });
        return;
      }
      insertSlides(result.slides);
      setFitVersion((v) => v + 1);
      setNotice({
        message: `Added ${result.slides.length} ${result.slides.length === 1 ? 'page' : 'pages'} from PDF.`,
        tone: 'success',
      });
    },
    [insertSlides, readOnly],
  );

  const handleInsertMathText = useCallback(
    (text: string) => {
      if (readOnly || !activeSlide) return;
      const vp = useViewportStore.getState();
      const center = screenToSlide(
        { x: vp.containerWidth / 2 || 600, y: vp.containerHeight / 2 || 360 },
        vp,
      );
      const toolState = useToolStore.getState();
      const basePreferred = text.includes('\n') ? 32 : 42;
      const preferredSize = getEffectiveTextSize(basePreferred, vp.scale, isCanvas);
      const fitW = isCanvas
        ? Math.max(400, (vp.containerWidth || 1200) / Math.max(0.1, vp.scale))
        : activeSlide.width;
      const fitH = isCanvas
        ? Math.max(300, (vp.containerHeight || 800) / Math.max(0.1, vp.scale))
        : activeSlide.height;
      const bounds = measureTextElementBounds(
        text,
        preferredSize,
        fitW,
        fitH,
        {
          fontFamily: 'atkinson',
          minFontSize: isCanvas
            ? getEffectiveTextSize(20, vp.scale, true)
            : 20,
        },
      );
      const x = isCanvas
        ? center.x - bounds.width / 2
        : Math.max(
            40,
            Math.min(activeSlide.width - bounds.width - 40, center.x - bounds.width / 2),
          );
      const y = isCanvas
        ? center.y - bounds.height / 2
        : Math.max(
            40,
            Math.min(activeSlide.height - bounds.height - 40, center.y - bounds.height / 2),
          );
      const el: TextElement = {
        id: createId(),
        type: 'text',
        text,
        x,
        y,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        width: bounds.width,
        height: bounds.height,
        fontSize: bounds.fontSize,
        color: toolState.color,
        align: 'left',
      };
      commitSlideElementsChange(activeSlideId, (draft) => {
        draft.push(el);
      });
      toolState.setActiveTool('select');
      actions.selection.selectOnly(el.id);
    },
    [actions.selection, activeSlide, activeSlideId, isCanvas, readOnly],
  );

  const handleInsertGraphBlob = useCallback(
    async (blob: Blob, width: number, height: number, alt: string) => {
      if (readOnly || !activeSlide) return;
      const assetId = await saveImageAsset(blob, 'image/png');
      const vp = useViewportStore.getState();
      const center = screenToSlide(
        { x: vp.containerWidth / 2 || 600, y: vp.containerHeight / 2 || 360 },
        vp,
      );
      const fitW = isCanvas
        ? getZoomCompensatedSize(Math.min((vp.containerWidth || 1000) * 0.6, width), vp.scale, true)
        : Math.min(activeSlide.width * 0.6, width);
      const fitH = (height / Math.max(1, width)) * fitW;
      const imgEl: BoardImageElement = {
        id: createId(),
        type: 'image',
        assetId,
        x: isCanvas ? center.x - fitW / 2 : (activeSlide.width - fitW) / 2,
        y: isCanvas ? center.y - fitH / 2 : (activeSlide.height - fitH) / 2,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        width: fitW,
        height: fitH,
        alt,
      };
      commitSlideElementsChange(activeSlideId, (draft) => {
        draft.unshift(imgEl);
      });
      useToolStore.getState().setActiveTool('select');
      actions.selection.selectOnly(imgEl.id);
    },
    [actions.selection, activeSlide, activeSlideId, isCanvas, readOnly],
  );

  const handleInsertSearchImage = useCallback(
    async (file: File, meta: InsertedImageMeta) => {
      if (readOnly || !activeSlide) return;
      const processed = await processImageFile(file);
      if (!processed.ok) {
        setNotice({ message: processed.error, tone: 'danger' });
        return;
      }
      const assetId = await saveImageAsset(processed.data.blob, processed.data.mimeType);
      const vp = useViewportStore.getState();
      const center = screenToSlide(
        { x: vp.containerWidth / 2 || 600, y: vp.containerHeight / 2 || 360 },
        vp,
      );
      const safeScale = Math.max(0.1, vp.scale);
      const maxW = isCanvas
        ? ((vp.containerWidth || 1200) * 0.55) / safeScale
        : Math.min(activeSlide.width * 0.55, 820);
      const ratio = isCanvas
        ? Math.min(1 / safeScale, maxW / Math.max(1, processed.data.width))
        : Math.min(1, maxW / Math.max(1, processed.data.width));
      const w = Math.round(processed.data.width * ratio);
      const h = Math.round(processed.data.height * ratio);
      const x = isCanvas
        ? center.x - w / 2
        : Math.max(40, Math.min(activeSlide.width - w - 40, center.x - w / 2));
      const y = isCanvas
        ? center.y - h / 2
        : Math.max(40, Math.min(activeSlide.height - h - 76, center.y - h / 2));
      const creditFontSize = getEffectiveTextSize(18, vp.scale, isCanvas);
      const creditGap = getZoomCompensatedSize(10, vp.scale, isCanvas);
      const creditH = getZoomCompensatedSize(44, vp.scale, isCanvas);
      const imgEl: BoardImageElement = {
        id: createId(),
        type: 'image',
        assetId,
        x,
        y,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        width: w,
        height: h,
        alt: meta.alt,
        ...(meta.credit ? { credit: meta.credit } : {}),
        ...(meta.author ? { author: meta.author } : {}),
        ...(meta.license ? { license: meta.license } : {}),
        ...(meta.sourceUrl ? { sourceUrl: meta.sourceUrl } : {}),
      };
      commitSlideElementsChange(activeSlideId, (draft) => {
        draft.unshift(imgEl);
        if (meta.credit) {
          draft.push({
            id: createId(),
            type: 'text',
            text: `Credit: ${meta.credit}`,
            x,
            y: y + h + creditGap,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            opacity: 0.85,
            width: Math.max(getZoomCompensatedSize(240, vp.scale, isCanvas), w),
            height: creditH,
            fontSize: creditFontSize,
            color: useToolStore.getState().color,
            align: 'left',
          });
        }
      });
      useToolStore.getState().setActiveTool('select');
      actions.selection.selectOnly(imgEl.id);
      setNotice({ message: 'Image added and saved on this device.', tone: 'success' });
    },
    [actions.selection, activeSlide, activeSlideId, isCanvas, readOnly],
  );

  const handleInsertArticleText = useCallback(
    (text: string, credit: string) => {
      const combined = credit ? `${text}\n\n— ${credit}` : text;
      handleInsertMathText(combined);
    },
    [handleInsertMathText],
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

  const handleGoToWork = useCallback(() => {
    if (!activeSlide) return;
    const vp = useViewportStore.getState();
    const bounds = computeAllElementsBounds(activeSlide.elements);
    const targetX = bounds ? bounds.x + bounds.width / 2 : activeSlide.width / 2;
    const targetY = bounds ? bounds.y + bounds.height / 2 : activeSlide.height / 2;
    const s = vp.scale;
    vp.setViewport({
      scale: s,
      offsetX: vp.containerWidth / 2 - targetX * s,
      offsetY: vp.containerHeight / 2 - targetY * s,
    });
  }, [activeSlide]);

  const handleZoomToFitAll = useCallback(() => {
    if (!activeSlide) return;
    const vp = useViewportStore.getState();
    const bounds = computeAllElementsBounds(activeSlide.elements);
    if (!bounds) {
      vp.fitToContainer(vp.containerWidth, vp.containerHeight, activeSlide.width, activeSlide.height);
      return;
    }
    const pad = 80;
    const bw = Math.max(100, bounds.width + pad * 2);
    const bh = Math.max(100, bounds.height + pad * 2);
    const nextScale = Math.max(
      0.1,
      Math.min(4, Math.min(vp.containerWidth / bw, vp.containerHeight / bh)),
    );
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    vp.setViewport({
      scale: nextScale,
      offsetX: vp.containerWidth / 2 - cx * nextScale,
      offsetY: vp.containerHeight / 2 - cy * nextScale,
    });
  }, [activeSlide]);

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

  const isWireframe = boardType === 'wireframe';

  useKeyboardShortcuts(
    isWireframe
      ? {}
      : {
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
        },
  );

  if (!activeSlide) {
    return (
      <main className="flex h-dvh items-center justify-center bg-canvas-surround p-6 text-ink">
        <p className="text-lg">No page is open.</p>
      </main>
    );
  }

  if (isWireframe) {
    return (
      <Suspense
        fallback={
          <main className="flex h-dvh items-center justify-center bg-surface text-ink">
            <p className="text-base font-bold">Opening Wireframe…</p>
          </main>
        }
      >
        <LazyWireframeWorkspace
          projectId={projectId}
          slideId={activeSlideId}
          saveStatus={autosave.status}
          readOnly={readOnly}
          onDownloadBackup={() => void autosave.downloadBackup()}
          onSelectProject={async (id) => {
            const ok = await autosave.switchToProject(id);
            if (ok) setFitVersion((v) => v + 1);
          }}
          onCreateNew={async (nextBoardType) => {
            await autosave.createNewProject(nextBoardType);
            setFitVersion((v) => v + 1);
          }}
          onDuplicateCurrent={autosave.duplicateCurrentProject}
          onDeleteProject={autosave.deleteProjectById}
        />
      </Suspense>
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
          isLandscapePhone={isLandscapePhone}
          isCanvas={isCanvas}
          currentIndex={actions.currentIndex}
          totalPages={actions.totalPages}
          onPrevPage={() => actions.navigateByDelta(-1)}
          onNextPage={() => actions.navigateByDelta(1)}
          activeSlideId={activeSlideId}
          readOnly={readOnly}
          saveStatus={autosave.status}
          onDownloadBackup={autosave.downloadBackup}
          onOpenProjects={() => setProjectsOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMaths={() => setMathsOpen(true)}
          onOpenExport={() => setExportOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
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

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {isLandscapePhone && !presentation.isPresenting ? (
          <LandscapeToolStrip
            slideId={activeSlideId}
            isCanvas={isCanvas}
            backgroundColor={activeSlide.background.color}
            elementCount={activeSlide.elements.length}
            readOnly={readOnly}
            onPaste={actions.selection.pasteClipboard}
            onAddShape={actions.handleAddShape}
            onStartPolygon={actions.handleStartPolygon}
            onAddImageFile={(file) => void handleImageFile(file)}
            onPasteImage={() => void imageDrop.pasteFromClipboardButton()}
          />
        ) : null}

        <main
          className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
          onDragOver={imageDrop.handleDragOver}
          onDragLeave={imageDrop.handleDragLeave}
          onDrop={imageDrop.handleDrop}
        >
          <SlideBoard
            slide={activeSlide}
            isCanvas={isCanvas}
            compact={isPhone}
            fitVersion={fitVersion}
            showZoomControls={!presentation.isPresenting && !isLandscapePhone}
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
      </div>

      {!isLandscapePhone || presentation.isPresenting ? (
        <FloatingControlBar
          slideId={activeSlideId}
          isCanvas={isCanvas}
          onGoToWork={isCanvas ? handleGoToWork : undefined}
          onZoomToFit={isCanvas ? handleZoomToFitAll : undefined}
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
      ) : null}

      <Sheet
        open={pagesSheetOpen}
        onOpenChange={setPagesSheetOpen}
        title="Pages"
        side={isPhone && !isLandscapePhone ? 'bottom' : 'left'}
      >
        <PagesSidebar
          readOnly={readOnly}
          onSelectSlide={() => setPagesSheetOpen(false)}
          onDeleteSlide={actions.handleDeleteSlide}
          onImportPdfFile={(file) => void handleImportPdfFile(file)}
        />
      </Sheet>

      <Sheet
        open={optionsSheetOpen}
        onOpenChange={setOptionsSheetOpen}
        title={isLandscapePhone ? 'Menu' : 'Options'}
        side={isPhone && !isLandscapePhone ? 'bottom' : 'right'}
      >
        <LandscapeZoomProperties
          slideId={activeSlideId}
          backgroundColor={activeSlide.background.color}
          elementCount={activeSlide.elements.length}
          readOnly={readOnly}
          onOpenProjects={() => {
            setOptionsSheetOpen(false);
            setProjectsOpen(true);
          }}
          onOpenSearch={() => {
            setOptionsSheetOpen(false);
            setSearchOpen(true);
          }}
          onOpenMaths={() => {
            setOptionsSheetOpen(false);
            setMathsOpen(true);
          }}
          onOpenExport={() => {
            setOptionsSheetOpen(false);
            setExportOpen(true);
          }}
          onOpenHelp={() => {
            setOptionsSheetOpen(false);
            setHelpOpen(true);
          }}
          onZoomStep={
            isLandscapePhone
              ? (factor) => {
                  const vp = useViewportStore.getState();
                  vp.zoomAtPoint(vp.scale * factor, {
                    x: vp.containerWidth / 2,
                    y: vp.containerHeight / 2,
                  });
                }
              : undefined
          }
          onResetScreen={
            isLandscapePhone
              ? () => {
                  setOptionsSheetOpen(false);
                  setFitVersion((v) => v + 1);
                }
              : undefined
          }
          buttonSize={buttonSize}
          onChangeButtonSize={setButtonSize}
          onSaveCopy={() => void autosave.downloadBackup()}
          onOpenCopyFile={(file) => void handleOpenCopyFile(file)}
          onAddImageFile={(file) => void handleImageFile(file)}
          onPasteImage={() => void imageDrop.pasteFromClipboardButton()}
        />
      </Sheet>

      <ProjectsDialog
        open={projectsOpen}
        currentProjectId={projectId}
        readOnly={readOnly}
        onOpenChange={setProjectsOpen}
        onSelectProject={async (id) => {
          const ok = await autosave.switchToProject(id);
          if (ok) setFitVersion((v) => v + 1);
        }}
        onCreateNew={async (nextBoardType) => {
          await autosave.createNewProject(nextBoardType);
          setFitVersion((v) => v + 1);
        }}
        onDuplicateCurrent={autosave.duplicateCurrentProject}
        onDeleteProject={autosave.deleteProjectById}
      />

      <ExportDialog
        open={exportOpen}
        projectName={projectName}
        isCanvas={isCanvas}
        selectionBounds={
          isCanvas && activeSlide
            ? getSelectionBounds(
                activeSlide.elements.filter((el) =>
                  actions.selection.selectedIds.includes(el.id),
                ),
              )
            : null
        }
        slides={slideIds.map((id) => slidesById[id]).filter((s) => s !== undefined)}
        activeSlideId={activeSlideId}
        onOpenChange={setExportOpen}
        onMessage={(message, tone) => {
          setDeletedInfo(null);
          setNotice({ message, tone });
        }}
      />

      {mathsOpen ? (
        <Suspense fallback={null}>
          <LazyMathsDialog
            open={mathsOpen}
            onOpenChange={setMathsOpen}
            onInsertText={handleInsertMathText}
            onInsertGraph={handleInsertGraphBlob}
          />
        </Suspense>
      ) : null}

      {pdfProgress ? (
        <Dialog
          open
          onOpenChange={() => undefined}
          title="Importing PDF"
          description={`Reading page ${pdfProgress.currentPage} of ${pdfProgress.totalPages}…`}
        >
          <div className="flex flex-col gap-3">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{
                  width: `${Math.round((pdfProgress.currentPage / Math.max(1, pdfProgress.totalPages)) * 100)}%`,
                }}
              />
            </div>
            <div className="flex justify-end">
              <Button
                variant="secondary"
                onClick={() => pdfAbortRef.current?.abort()}
              >
                Cancel
              </Button>
            </div>
          </div>
        </Dialog>
      ) : null}

      <SearchPanel
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onInsertImage={handleInsertSearchImage}
        onInsertArticleText={handleInsertArticleText}
      />

      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />

      {!presentation.isPresenting ? <WelcomeTip /> : null}

      <PwaUpdateBanner />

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
