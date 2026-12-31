import { Hand, Pen } from 'lucide-react';
import { useToolStore } from '../../core/store';
import { ToolButton } from '../../shared/ui';

export interface ToolRailProps {
  orientation?: 'vertical' | 'horizontal';
}

export function ToolRail({ orientation = 'vertical' }: ToolRailProps) {
  const activeTool = useToolStore((state) => state.activeTool);
  const setActiveTool = useToolStore((state) => state.setActiveTool);

  return (
    <>
      <ToolButton
        icon={<Pen className="h-5 w-5" />}
        label="Pen"
        active={activeTool === 'pen'}
        orientation={orientation}
        onClick={() => setActiveTool('pen')}
      />
      <ToolButton
        icon={<Hand className="h-5 w-5" />}
        label="Hand"
        active={activeTool === 'hand'}
        orientation={orientation}
        onClick={() => setActiveTool('hand')}
      />
    </>
  );
}
