import { BoardStage } from '../core/canvas/BoardStage';
import { StrokeShape } from '../core/canvas/StrokeShape';
import type { useLiveDrawing } from '../core/canvas/useLiveDrawing';
import { assertNever, type Slide } from '../core/model';

export interface SlideBoardProps {
  slide: Slide;
  compact: boolean;
  fitVersion: number;
  showZoomControls: boolean;
  onResetPanels: () => void;
  drawing: ReturnType<typeof useLiveDrawing>;
}

export function SlideBoard({
  slide,
  compact,
  fitVersion,
  showZoomControls,
  onResetPanels,
  drawing,
}: SlideBoardProps) {
  return (
    <BoardStage
      slide={slide}
      compact={compact}
      fitVersion={fitVersion}
      showZoomControls={showZoomControls}
      onResetPanels={onResetPanels}
      liveLayerRef={drawing.liveLayerRef}
      onStagePointerDown={drawing.handlePointerDown}
      onStagePointerMove={drawing.handlePointerMove}
      onStagePointerUp={drawing.handlePointerUp}
      onStagePointerCancel={drawing.handlePointerCancel}
      committedChildren={slide.elements.map((element) => {
        switch (element.type) {
          case 'stroke':
            return (
              <StrokeShape
                key={element.id}
                stroke={element}
                backgroundColor={slide.background.color}
              />
            );
          default:
            return assertNever(element.type);
        }
      })}
    />
  );
}
