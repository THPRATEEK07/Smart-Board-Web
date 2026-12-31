import { Redo2, Undo2 } from 'lucide-react';
import {
  redoCurrentSlide,
  undoCurrentSlide,
  useHistoryStore,
} from '../../core/history/historyStore';
import { Button } from '../../shared/ui';

export interface UndoRedoButtonsProps {
  slideId: string;
  compact?: boolean;
  readOnly?: boolean;
}

export function UndoRedoButtons({
  slideId,
  compact = false,
  readOnly = false,
}: UndoRedoButtonsProps) {
  const canUndo = useHistoryStore(
    (state) => (state.bySlideId[slideId]?.undo.length ?? 0) > 0,
  );
  const canRedo = useHistoryStore(
    (state) => (state.bySlideId[slideId]?.redo.length ?? 0) > 0,
  );

  return (
    <div className="flex items-center gap-1" role="group" aria-label="History">
      <Button
        variant="ghost"
        aria-label="Undo"
        disabled={readOnly || !canUndo}
        onClick={() => undoCurrentSlide(slideId)}
        className="px-3"
      >
        <Undo2 className="h-5 w-5" aria-hidden="true" />
        {compact ? null : <span>Undo</span>}
      </Button>
      <Button
        variant="ghost"
        aria-label="Redo"
        disabled={readOnly || !canRedo}
        onClick={() => redoCurrentSlide(slideId)}
        className="px-3"
      >
        <Redo2 className="h-5 w-5" aria-hidden="true" />
        {compact ? null : <span>Redo</span>}
      </Button>
    </div>
  );
}
