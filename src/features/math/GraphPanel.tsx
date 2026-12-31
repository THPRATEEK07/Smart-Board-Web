import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../shared/ui';
import { createId } from '../../shared/utils/id';
import {
  drawGraphToCanvas,
  GRAPH_COLORS,
  renderGraphToPngBlob,
  type GraphFunctionEntry,
  type GraphRange,
} from './graphRenderer';

export interface GraphPanelProps {
  onInsertGraph: (blob: Blob, width: number, height: number, alt: string) => Promise<void>;
}

export function GraphPanel({ onInsertGraph }: GraphPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [functions, setFunctions] = useState<GraphFunctionEntry[]>([
    { id: 'fn-1', expression: 'x^2 - 2', color: GRAPH_COLORS[0] },
    { id: 'fn-2', expression: 'x + 1', color: GRAPH_COLORS[1] },
  ]);
  const [range, setRange] = useState<GraphRange>({
    xMin: -6,
    xMax: 6,
    yMin: -6,
    yMax: 6,
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [inserting, setInserting] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const res = drawGraphToCanvas(canvas, functions, range, 'rad');
    setErrors(res.errors);
  }, [functions, range]);

  const addFunction = () => {
    if (functions.length >= 5) return;
    const color = GRAPH_COLORS[functions.length % GRAPH_COLORS.length] ?? GRAPH_COLORS[0];
    setFunctions((prev) => [...prev, { id: createId(), expression: 'sin(x)', color }]);
  };

  const handleInsert = async () => {
    setInserting(true);
    try {
      const rendered = await renderGraphToPngBlob(functions, range, 'rad');
      if ('blob' in rendered) {
        const label = functions
          .map((f) => f.expression.trim())
          .filter(Boolean)
          .join(', ');
        await onInsertGraph(
          rendered.blob,
          rendered.width,
          rendered.height,
          label ? `Graph: ${label}` : 'Graph',
        );
      }
    } finally {
      setInserting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-md border border-border bg-white">
        <canvas
          ref={canvasRef}
          width={640}
          height={420}
          className="block h-auto w-full"
          aria-label="Graph preview"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        {functions.map((fn) => (
          <div key={fn.id} className="flex items-center gap-2">
            <span
              className="h-4 w-4 shrink-0 rounded-full border border-border-strong"
              style={{ backgroundColor: fn.color }}
              aria-hidden="true"
            />
            <span className="text-sm font-bold text-ink-muted">y =</span>
            <input
              type="text"
              aria-label="Function formula"
              value={fn.expression}
              onChange={(e) => {
                const value = e.target.value;
                setFunctions((prev) =>
                  prev.map((item) =>
                    item.id === fn.id ? { ...item, expression: value } : item,
                  ),
                );
              }}
              placeholder="e.g. x^2 - 2 or sin(x)"
              className="min-h-10 flex-1 rounded-md border border-border bg-surface px-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
            <button
              type="button"
              aria-label="Remove function"
              disabled={functions.length <= 1}
              onClick={() =>
                setFunctions((prev) => prev.filter((item) => item.id !== fn.id))
              }
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-danger-soft hover:text-danger disabled:opacity-30"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        {functions.length < 5 ? (
          <button
            type="button"
            onClick={addFunction}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-md border border-dashed border-border-strong text-xs font-bold text-ink-muted hover:border-accent hover:text-accent"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add another function</span>
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-4 gap-1.5 text-xs">
        {(
          [
            ['xMin', 'x min'],
            ['xMax', 'x max'],
            ['yMin', 'y min'],
            ['yMax', 'y max'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex flex-col gap-0.5 font-bold text-ink-muted">
            <span>{label}</span>
            <input
              type="number"
              value={range[key]}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  setRange((prev) => ({ ...prev, [key]: n }));
                }
              }}
              className="min-h-9 rounded-md border border-border bg-surface px-2 text-sm font-normal text-ink"
            />
          </label>
        ))}
      </div>

      {errors.length > 0 ? (
        <p className="m-0 text-xs text-danger">{errors[0]}</p>
      ) : null}

      <Button
        variant="primary"
        disabled={inserting}
        onClick={() => void handleInsert()}
        className="w-full"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>{inserting ? 'Adding graph…' : 'Add graph to page'}</span>
      </Button>
    </div>
  );
}
