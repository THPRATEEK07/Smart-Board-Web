import { useState } from 'react';
import { BoardStage } from '../core/canvas/BoardStage';
import { StrokeShape } from '../core/canvas/StrokeShape';
import { assertNever, type Slide } from '../core/model';
import { DEFAULT_SHAPE_FILL_OPACITY, useViewportStore } from '../core/store';
import { ImageCropModal } from '../features/images/ImageCropModal';
import { ImageNode } from '../features/images/ImageNode';
import { getSelectionBounds } from '../features/selection/selectionGeometry';
import { SelectionMenu } from '../features/selection/SelectionMenu';
import { SelectionOverlay } from '../features/selection/SelectionOverlay';
import { ShapeNode } from '../features/shapes/ShapeNode';
import { isFillableShape } from '../features/shapes/shapePaths';
import { TextEditorOverlay } from '../features/text/TextEditorOverlay';
import { TextNode } from '../features/text/TextNode';
import type { useBoardActions } from './useBoardActions';

export interface SlideBoardProps {
  slide: Slide;
  compact: boolean;
  fitVersion: number;
  showZoomControls: boolean;
  readOnly: boolean;
  onResetPanels: () => void;
  actions: ReturnType<typeof useBoardActions>;
}

export function SlideBoard({
  slide,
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
  const [croppingImageId, setCroppingImageId] = useState<string | null>(null);

  const selectedSet = new Set(actions.selection.selectedIds);
  const selectedElements = slide.elements.filter((el) => selectedSet.has(el.id));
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

  const selectedFillableShapes = selectedElements.filter(
    (el): el is Extract<typeof el, { type: 'shape' }> =>
      el.type === 'shape' && isFillableShape(el.shape),
  );
  const firstFillable = selectedFillableShapes[0] ?? null;

  // Render images -> shapes -> text -> strokes so writing always stays visible
  // on top of images and filled shapes.
  const orderedElements = [
    ...slide.elements.filter((el) => el.type === 'image'),
    ...slide.elements.filter((el) => el.type === 'shape'),
    ...slide.elements.filter((el) => el.type === 'text'),
    ...slide.elements.filter((el) => el.type === 'stroke'),
  ];

  return (
    <>
      <BoardStage
        slide={slide}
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
            selectedAngle={selectedAngle}
            marqueeRect={actions.selection.marqueeRect}
            lassoPoints={actions.selection.lassoPoints}
          />
        }
        committedChildren={orderedElements.map((element) => {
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
                  backgroundColor={slide.background.color}
                />
              );
            default:
              return assertNever(element);
          }
        })}
      />

      {selectionBounds && !croppingImage && !editingText ? (
        <SelectionMenu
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
          onCrop={
            selectedImage && !readOnly
              ? () => setCroppingImageId(selectedImage.id)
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
        />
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

      {editingText && editingText.type === 'text' ? (
        <TextEditorOverlay
          element={editingText}
          viewport={{ scale, offsetX, offsetY }}
          backgroundColor={slide.background.color}
          onCommit={(text, width, height) =>
            actions.handleCommitTextEdit(editingText.id, text, width, height)
          }
          onCancel={() => actions.handleCancelTextEdit(editingText.id)}
        />
      ) : null}
    </>
  );
}
