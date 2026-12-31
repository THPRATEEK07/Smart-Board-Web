import { Eraser, Hand, Pen } from 'lucide-react';
import { useToolStore } from '../../core/store';
import { ToolButton } from '../../shared/ui';

export interface ToolRailProps {
  orientation?: 'vertical' | 'horizontal';
  readOnly?: boolean;
}

export function ToolRail({
  orientation = 'vertical',
  readOnly = false,
}: ToolRailProps) {
  const activeTool = useToolStore((state) => state.activeTool);
  const setActiveTool = useToolStore((state) => state.setActiveTool);

  return (
    <>
      <ToolButton
        icon={<Pen className="h-5 w-5" />}
        label="Pen"
        active={activeTool === 'pen'}
        disabled={readOnly}
        orientation={orientation}
        onClick={() => setActiveTool('pen')}
      />
      <ToolButton
        icon={<Eraser className="h-5 w-5" />}
        label="Eraser"
        active={activeTool === 'eraser'}
        disabled={readOnly}
        orientation={orientation}
        onClick={() => setActiveTool('eraser')}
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
