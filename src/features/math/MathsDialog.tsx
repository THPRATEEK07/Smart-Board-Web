import { useState } from 'react';
import { Dialog } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { CalculatorPanel } from './CalculatorPanel';
import { EquationPanel } from './EquationPanel';
import { GraphPanel } from './GraphPanel';

type MathsTab = 'calc' | 'graph' | 'equation';

export interface MathsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsertText: (text: string) => void;
  onInsertGraph: (blob: Blob, width: number, height: number, alt: string) => Promise<void>;
}

export function MathsDialog({
  open,
  onOpenChange,
  onInsertText,
  onInsertGraph,
}: MathsDialogProps) {
  const [tab, setTab] = useState<MathsTab>('calc');

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Maths tools"
      description="Calculator, function graphs, and formulas — all working offline."
      className="max-h-[92dvh] max-w-2xl overflow-y-auto"
    >
      <div
        role="tablist"
        aria-label="Maths tool tabs"
        className="mb-3 grid grid-cols-3 gap-1 rounded-md bg-surface-muted p-1"
      >
        {(
          [
            ['calc', 'Calculator'],
            ['graph', 'Graph'],
            ['equation', 'Equation'],
          ] as const
        ).map(([id, label]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={cn(
                'min-h-10 cursor-pointer rounded-sm text-sm font-bold',
                active ? 'bg-surface text-accent shadow-sm' : 'text-ink-muted hover:text-ink',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {tab === 'calc' ? (
        <CalculatorPanel
          onInsertText={(text) => {
            onInsertText(text);
            onOpenChange(false);
          }}
        />
      ) : tab === 'graph' ? (
        <GraphPanel
          onInsertGraph={async (blob, w, h, alt) => {
            await onInsertGraph(blob, w, h, alt);
            onOpenChange(false);
          }}
        />
      ) : (
        <EquationPanel
          onInsertEquation={(text) => {
            onInsertText(text);
            onOpenChange(false);
          }}
        />
      )}
    </Dialog>
  );
}

export default MathsDialog;
