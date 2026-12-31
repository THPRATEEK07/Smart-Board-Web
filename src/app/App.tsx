import { useCallback, useState } from 'react';
import { BoardStage } from '../core/canvas/BoardStage';
import { StrokeShape } from '../core/canvas/StrokeShape';
import { useLiveDrawing } from '../core/canvas/useLiveDrawing';
import { assertNever, type Stroke } from '../core/model';
import { useDocumentStore, useToolStore } from '../core/store';
import { ToolRail } from '../features/tools/ToolRail';
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts';
import { useLayoutMode } from '../shared/hooks/useLayoutMode';
import { DEFAULT_BACKGROUND_COLOR } from '../shared/tokens/palette';
import { AppShell } from './AppShell';
import { ProjectTitleInput } from './ProjectTitleInput';

export function App() {
  const layout = useLayoutMode();
  const activeSlideId = useDocumentStore((state) => state.activeSlideId);
  const activeSlide = useDocumentStore((state) => state.slidesById[activeSlideId]);
  const addElement = useDocumentStore((state) => state.addElement);
  const setActiveTool = useToolStore((state) => state.setActiveTool);
  const [resetSignal, setResetSignal] = useState(0);

  const handleCommitStroke = useCallback(
    (stroke: Stroke) => {
      addElement(activeSlideId, stroke);
    },
    [activeSlideId, addElement],
  );

  const drawing = useLiveDrawing({
    backgroundColor: activeSlide?.background.color ?? DEFAULT_BACKGROUND_COLOR,
    onCommitStroke: handleCommitStroke,
  });

  useKeyboardShortcuts({
    onSelectTool: (tool) => {
      if (tool === 'pen' || tool === 'hand') setActiveTool(tool);
    },
  });

  if (!activeSlide) {
    return (
      <main className="flex h-dvh items-center justify-center bg-canvas-surround p-6 text-ink">
        <p className="text-lg">No page is open.</p>
      </main>
    );
  }

  return (
    <AppShell
      key={resetSignal}
      layout={layout}
      topBarLeft={<ProjectTitleInput compact={layout === 'phone'} />}
      toolbar={<ToolRail orientation={layout === 'phone' ? 'horizontal' : 'vertical'} />}
      board={
        <BoardStage
          slide={activeSlide}
          compact={layout === 'phone'}
          onResetPanels={() => setResetSignal((count) => count + 1)}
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
      }
    />
  );
}
