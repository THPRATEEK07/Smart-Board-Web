import { useState } from 'react';
import { BoardStage } from '../core/canvas/BoardStage';
import { useDocumentStore, useToolStore } from '../core/store';
import { ToolRail } from '../features/tools/ToolRail';
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts';
import { useLayoutMode } from '../shared/hooks/useLayoutMode';
import { AppShell } from './AppShell';
import { ProjectTitleInput } from './ProjectTitleInput';

export function App() {
  const layout = useLayoutMode();
  const activeSlide = useDocumentStore(
    (state) => state.slidesById[state.activeSlideId],
  );
  const setActiveTool = useToolStore((state) => state.setActiveTool);
  const [resetSignal, setResetSignal] = useState(0);

  useKeyboardShortcuts({
    onSelectTool: (tool) => {
      if (tool === 'hand') setActiveTool(tool);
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
        />
      }
    />
  );
}
