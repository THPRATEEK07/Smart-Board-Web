import { useMemo, useState } from 'react';
import { BoardStage } from '../core/canvas/BoardStage';
import { StrokeBatchShape } from '../core/canvas/StrokeBatchLayer';
import { StrokeShape } from '../core/canvas/StrokeShape';
import {
  getVisibleElements,
  getVisibleWorldRect,
} from '../core/canvas/viewportCulling';
import { commitSlideElementsChange } from '../core/history/historyStore';
import { assertNever, type BoardElement, type Slide, type Stroke } from '../core/model';
import { DEFAULT_SHAPE_FILL_OPACITY, useViewportStore } from '../core/store';
import { RemoveBgModal } from '../features/bg-remove/RemoveBgModal';
import { ImageCropModal } from '../features/images/ImageCropModal';
import { ImageNode } from '../features/images/ImageNode';
import {
  areElementsSingleGroup,
  hasGroupedElement,
} from '../features/selection/groupAndLayer';
import { getSelectionBounds } from '../features/selection/selectionGeometry';
import { SelectionMenu } from '../features/selection/SelectionMenu';
import { SelectionOverlay } from '../features/selection/SelectionOverlay';
import { ShapeNode } from '../features/shapes/ShapeNode';
import { isFillableShape } from '../features/shapes/shapePaths';
import { resolveTextBackdropColor } from '../features/text/textBackdrop';
import { TextEditorOverlay } from '../features/text/TextEditorOverlay';
import { TextNode } from '../features/text/TextNode';
import type { useBoardActions } from './useBoardActions';

export interface SlideBoardProps {
  slide: Slide;
  isCanvas?: boolean;
  compact: boolean;
  fitVersion: number;
  showZoomControls: boolean;
  readOnly: boolean;
  onResetPanels: () => void;
  actions: ReturnType<typeof useBoardActions>;
}

export function SlideBoard({
  slide,
  isCanvas = false,
  compact,
  fitVersion,
  showZoomControls,
  readOnly,
  onResetPanels,
  actions,
}: SlideBoardProps) {
  const scale = useViewportStore((state) => state.scale);
  const offsetX = useViewportStore((state) => state.offsetX);
  const offsetY = useViewportStore((state) => state.offsetY);
  const containerWidth = useViewportStore((state) => state.containerWidth);
  const containerHeight = useViewportStore((state) => state.containerHeight);
  const [croppingImageId, setCroppingImageId] = useState<string | null>(null);
  const [bgRemoveImageId, setBgRemoveImageId] = useState<string | null>(null);

  // Viewport culling: on Big canvas boards, only draw items currently on screen!
  const renderedElements = useMemo(() => {
    if (!isCanvas || containerWidth <= 0 || containerHeight <= 0) {
      return slide.elements;
    }
    const view = getVisibleWorldRect(containerWidth, containerHeight, scale, offsetX, offsetY, 160);
    return getVisibleElements(slide.elements, view);
  }, [containerHeight, containerWidth, isCanvas, offsetX, offsetY, scale, slide.elements]);

  const selectedSet = useMemo(
    () => new Set(actions.selection.selectedIds),
    [actions.selection.selectedIds],
  );
  const selectedElements = useMemo(
    () => (selectedSet.size === 0 ? [] : slide.elements.filter((el) => selectedSet.has(el.id))),
    [selectedSet, slide.elements],
  );

  // On Big canvas boards, batch contiguous runs of strokes into single Konva Shapes
  // using cached Path2D fills so 5,000 strokes draw in milliseconds instead of 5,000 nodes.
  const committedNodes = useMemo(() => {
    if (!isCanvas) {
      return renderedElements.map((element) => {
        switch (element.type) {
          case 'image':
            return <ImageNode key={element.id} element={element} />;
          case 'stroke':
            return (
              <StrokeShape
                key={element.id}
                stroke={element}
                backgroundColor={slide.background.color}
              />
            );
          case 'shape':
            return (
              <ShapeNode
                key={element.id}
                element={element}
                backgroundColor={slide.background.color}
              />
            );
          case 'text':
            return element.id === actions.editingTextId ? null : (
              <TextNode
                key={element.id}
                element={element}
                backgroundColor={resolveTextBackdropColor(
                  element,
                  slide.elements,
                  slide.background.color,
                )}
              />
            );
          default:
            return assertNever(element);
        }
      });
    }

    const nodes: React.ReactNode[] = [];
    let strokeRun: Stroke[] = [];
    let runIndex = 0;

    const flushStrokeRun = () => {
      if (strokeRun.length === 0) return;
      nodes.push(
        <StrokeBatchShape
          key={`stroke-batch-${runIndex}`}
          strokes={strokeRun}
          backgroundColor={slide.background.color}
        />,
      );
      runIndex += 1;
      strokeRun = [];
    };

    for (let i = 0; i < renderedElements.length; i += 1) {
      const element: BoardElement | undefined = renderedElements[i];
      if (!element) continue;
      if (element.type === 'stroke') {
        strokeRun.push(element);
        continue;
      }
      flushStrokeRun();
      switch (element.type) {
        case 'image':
          nodes.push(<ImageNode key={element.id} element={element} />);
          break;
        case 'shape':
          nodes.push(
            <ShapeNode
              key={element.id}
              element={element}
              backgroundColor={slide.background.color}
            />,
          );
          break;
        case 'text':
          if (element.id !== actions.editingTextId) {
            nodes.push(
              <TextNode
                key={element.id}
                element={element}
                backgroundColor={resolveTextBackdropColor(
                  element,
                  slide.elements,
                  slide.background.color,
                )}
              />,
            );
          }
          break;
        default:
          assertNever(element);
      }
    }
    flushStrokeRun();
    return nodes;
  }, [actions.editingTextId, isCanvas, renderedElements, slide.background.color, slide.elements]);
  const selectionBounds = getSelectionBounds(selectedElements);
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;
  const selectedAngle =
    singleSelected && singleSelected.type === 'shape' && singleSelected.shape === 'angle'
      ? singleSelected
      : null;
  const selectedImage =
    singleSelected && singleSelected.type === 'image' ? singleSelected : null;
  const selectedText =
    singleSelected && singleSelected.type === 'text' ? singleSelected : null;
  const editingText =
    actions.editingTextId && !readOnly
      ? (slide.elements.find(
          (el) => el.id === actions.editingTextId && el.type === 'text',
        ) ?? null)
      : null;
  const croppingImage =
    croppingImageId && !readOnly
      ? (slide.elements.find(
          (el) => el.id === croppingImageId && el.type === 'image',
        ) ?? null)
      : null;

  const selectedStrokes = selectedElements.filter((e) => e.type === 'stroke');
  const firstStroke = selectedStrokes[0]?.type === 'stroke' ? selectedStrokes[0] : null;
  const selectedFillableShapes = selectedElements.filter(
    (el): el is Extract<typeof el, { type: 'shape' }> =>
      el.type === 'shape' && isFillableShape(el.shape),
  );
  const firstFillable = selectedFillableShapes[0] ?? null;
  const isLocked = selectedElements.some((el) => Boolean(el.locked));
  const canGroup = selectedElements.length >= 2 && !areElementsSingleGroup(selectedElements);
  const canUngroup = hasGroupedElement(selectedElements);

  return (
    <>
      <BoardStage
        slide={slide}
        isCanvas={isCanvas}
        compact={compact}
        fitVersion={fitVersion}
        showZoomControls={showZoomControls}
        onResetPanels={onResetPanels}
        onStylusAutoEnabled={actions.onStylusAutoEnabled}
        liveLayerRef={actions.liveLayerRef}
        onStagePointerDown={actions.onStagePointerDown}
        onStagePointerMove={actions.onStagePointerMove}
        onStagePointerUp={actions.onStagePointerUp}
        onStagePointerCancel={actions.onStagePointerCancel}
        selectionChildren={
          <SelectionOverlay
            bounds={selectionBounds}
            scale={scale}
            isLocked={isLocked}
            selectedAngle={selectedAngle}
            marqueeRect={actions.selection.marqueeRect}
            lassoPoints={actions.selection.lassoPoints}
            polygonDraftPoints={actions.polygonDraftPoints}
          />
        }
        committedChildren={committedNodes}
      />

      {selectionBounds && !croppingImage && !editingText ? (
        <SelectionMenu
          key={actions.selection.selectedIds.join(',')}
          bounds={selectionBounds}
          viewport={{ scale, offsetX, offsetY }}
          hasClipboard={actions.selection.hasClipboard}
          readOnly={readOnly}
          onCopy={actions.selection.copySelected}
          onPaste={actions.selection.pasteClipboard}
          onDuplicate={actions.selection.duplicateSelected}
          onDelete={actions.selection.deleteSelected}
          onEditText={
            selectedText && !readOnly
              ? () => actions.setEditingTextId(selectedText.id)
              : undefined
          }
          strokeWidthProps={
            firstStroke && !readOnly
              ? {
                  width: firstStroke.width,
                  color: firstStroke.color,
                  onChange: (nextWidth) => {
                    const ids = new Set(selectedStrokes.map((s) => s.id));
                    commitSlideElementsChange(slide.id, (draft) => {
                      for (const el of draft) {
                        if (el.type === 'stroke' && ids.has(el.id)) {
                          el.width = nextWidth;
                        }
                      }
                    });
                  },
                }
              : undefined
          }
          textStyleProps={
            selectedText && !readOnly
              ? {
                  fontSize: selectedText.fontSize,
                  fontFamily: selectedText.fontFamily ?? 'atkinson',
                  color: selectedText.color,
                  bold: Boolean(selectedText.bold),
                  italic: Boolean(selectedText.italic),
                  underline: Boolean(selectedText.underline),
                  align: selectedText.align ?? 'left',
                  backgroundColor: slide.background.color,
                  onChange: (patch) => actions.handleUpdateTextStyle([selectedText.id], patch),
                }
              : undefined
          }
          onCrop={
            selectedImage && !readOnly
              ? () => setCroppingImageId(selectedImage.id)
              : undefined
          }
          onRemoveBg={
            selectedImage && !readOnly
              ? () => setBgRemoveImageId(selectedImage.id)
              : undefined
          }
          fillProps={
            firstFillable && !readOnly
              ? {
                  fillColor: firstFillable.fillColor ?? null,
                  fillOpacity: firstFillable.fillOpacity ?? DEFAULT_SHAPE_FILL_OPACITY,
                  onChangeColor: (color) =>
                    actions.handleUpdateShapesFill(
                      selectedFillableShapes.map((s) => s.id),
                      color,
                      firstFillable.fillOpacity ?? DEFAULT_SHAPE_FILL_OPACITY,
                    ),
                  onChangeOpacity: (opacity) =>
                    actions.handleUpdateShapesFill(
                      selectedFillableShapes.map((s) => s.id),
                      firstFillable.fillColor ?? null,
                      opacity,
                    ),
                }
              : undefined
          }
          arrangeProps={
            !readOnly
              ? {
                  isLocked,
                  canGroup,
                  canUngroup,
                  onGroup: actions.selection.groupSelected,
                  onUngroup: actions.selection.ungroupSelected,
                  onToggleLock: actions.selection.toggleLockSelected,
                  onReorderLayer: actions.selection.reorderLayerSelected,
                }
              : undefined
          }
        />
      ) : null}

      {actions.polygonDraftPoints.length > 0 ? (
        <div
          role="toolbar"
          aria-label="Freeform polygon actions"
          data-testid="polygon-draft-bar"
          className="fixed top-16 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-lg"
          style={{ zIndex: 'var(--sb-z-topbar)' }}
        >
          <span className="text-sm font-bold text-ink">
            {actions.polygonDraftPoints.length} points
          </span>
          <button
            type="button"
            disabled={actions.polygonDraftPoints.length < 3}
            onClick={actions.handleFinishPolygon}
            className="min-h-10 cursor-pointer rounded-md bg-accent px-3 text-sm font-bold text-on-accent disabled:opacity-40"
          >
            Finish shape
          </button>
          <button
            type="button"
            onClick={actions.handleUndoPolygonPoint}
            className="min-h-10 cursor-pointer rounded-md border border-border px-2.5 text-sm font-bold text-ink hover:bg-surface-hover"
          >
            Undo point
          </button>
          <button
            type="button"
            onClick={actions.handleCancelPolygon}
            className="min-h-10 cursor-pointer rounded-md border border-border px-2.5 text-sm font-bold text-ink hover:bg-surface-hover"
          >
            Cancel
          </button>
        </div>
      ) : null}

      {croppingImage && croppingImage.type === 'image' ? (
        <ImageCropModal
          element={croppingImage}
          onApply={(crop) => {
            actions.handleApplyImageCrop(croppingImage.id, crop);
            setCroppingImageId(null);
          }}
          onClose={() => setCroppingImageId(null)}
        />
      ) : null}

      {(() => {
        const target = bgRemoveImageId
          ? slide.elements.find((e) => e.id === bgRemoveImageId && e.type === 'image')
          : null;
        if (!target || target.type !== 'image') return null;
        return (
          <RemoveBgModal
            open
            assetId={target.assetId}
            originalAssetId={target.originalAssetId}
            onClose={() => setBgRemoveImageId(null)}
            onApply={(res) => {
              commitSlideElementsChange(slide.id, (draft) => {
                const el = draft.find((item) => item.id === target.id && item.type === 'image');
                if (el && el.type === 'image') {
                  el.assetId = res.assetId;
                  el.originalAssetId = res.originalAssetId;
                }
              });
            }}
            onUseOriginal={(origId) => {
              commitSlideElementsChange(slide.id, (draft) => {
                const el = draft.find((item) => item.id === target.id && item.type === 'image');
                if (el && el.type === 'image') {
                  el.assetId = origId;
                  delete el.originalAssetId;
                }
              });
            }}
          />
        );
      })()}

      {editingText && editingText.type === 'text' ? (
        <TextEditorOverlay
          element={editingText}
          viewport={{ scale, offsetX, offsetY }}
          backgroundColor={slide.background.color}
          onStyleChange={(patch) => actions.handleUpdateTextStyle([editingText.id], patch)}
          onCommit={(text, width, height) =>
            actions.handleCommitTextEdit(editingText.id, text, width, height)
          }
          onCancel={() => actions.handleCancelTextEdit(editingText.id)}
        />
      ) : null}
    </>
  );
}
