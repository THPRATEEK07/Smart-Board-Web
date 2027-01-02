import { useState } from 'react';
import { Button, Dialog } from '../../shared/ui';

export interface WireframeRepeatDialogProps {
  open: boolean;
  sourceLabel: string;
  onOpenChange: (open: boolean) => void;
  onApply: (opts: {
    cols: number;
    rows: number;
    gapX: number;
    gapY: number;
    sampleData: string;
  }) => void;
}

export function WireframeRepeatDialog({
  open,
  sourceLabel,
  onOpenChange,
  onApply,
}: WireframeRepeatDialogProps) {
  const [cols, setCols] = useState('3');
  const [rows, setRows] = useState('1');
  const [gapX, setGapX] = useState('16');
  const [gapY, setGapY] = useState('16');
  const [sampleData, setSampleData] = useState(
    `${sourceLabel || 'Item 1'}\nItem 2\nItem 3\nItem 4`,
  );

  const safeCols = Math.max(1, Math.min(10, Number.parseInt(cols, 10) || 1));
  const safeRows = Math.max(1, Math.min(10, Number.parseInt(rows, 10) || 1));
  const copyCount = Math.max(0, safeCols * safeRows - 1);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Repeat in row or grid"
      description="Create evenly spaced copies with optional sample labels (one per line)."
      className="max-w-md"
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
            Columns
            <input
              type="number"
              min={1}
              max={10}
              data-testid="wf-repeat-cols"
              value={cols}
              onChange={(e) => setCols(e.target.value)}
              className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
            Rows
            <input
              type="number"
              min={1}
              max={10}
              data-testid="wf-repeat-rows"
              value={rows}
              onChange={(e) => setRows(e.target.value)}
              className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
            Horizontal gap (px)
            <input
              type="number"
              min={0}
              max={200}
              value={gapX}
              onChange={(e) => setGapX(e.target.value)}
              className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
            Vertical gap (px)
            <input
              type="number"
              min={0}
              max={200}
              value={gapY}
              onChange={(e) => setGapY(e.target.value)}
              className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
          Sample labels (optional, one per line)
          <textarea
            rows={4}
            data-testid="wf-repeat-data"
            value={sampleData}
            onChange={(e) => setSampleData(e.target.value)}
            placeholder={'Alpha\nBeta\nGamma'}
            className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm font-normal text-ink"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={copyCount === 0}
            data-testid="wf-repeat-apply"
            onClick={() => {
              onApply({
                cols: safeCols,
                rows: safeRows,
                gapX: Math.max(0, Number.parseInt(gapX, 10) || 0),
                gapY: Math.max(0, Number.parseInt(gapY, 10) || 0),
                sampleData,
              });
              onOpenChange(false);
            }}
          >
            Add {copyCount} {copyCount === 1 ? 'copy' : 'copies'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
