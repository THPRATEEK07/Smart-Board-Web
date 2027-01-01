import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../shared/ui';
import { createId } from '../../shared/utils/id';
import { parseNumberInput } from './exactFormat';
import {
  DEFAULT_POINT_OPTIONS,
  drawGraphToCanvas,
  fitRangeToPoints,
  formatPointLabel,
  GRAPH_COLORS,
  renderGraphToPngBlob,
  type GraphFunctionEntry,
  type GraphPointEntry,
  type GraphPointOptions,
  type GraphRange,
} from './graphRenderer';

export interface GraphPanelProps {
  onInsertGraph: (blob: Blob, width: number, height: number, alt: string) => Promise<void>;
}

const DEFAULT_POINT_NAMES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function nextPointLabel(points: readonly GraphPointEntry[]): string {
  const used = new Set(points.map((p) => p.label.trim().toUpperCase()));
  for (const ch of DEFAULT_POINT_NAMES) {
    if (!used.has(ch)) return ch;
  }
  return `P${points.length + 1}`;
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
  const [points, setPoints] = useState<GraphPointEntry[]>([]);
  const [pointOptions, setPointOptions] = useState<GraphPointOptions>(DEFAULT_POINT_OPTIONS);
  const [newX, setNewX] = useState('');
  const [newY, setNewY] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [pointError, setPointError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editX, setEditX] = useState('');
  const [editY, setEditY] = useState('');
  const [editLabel, setEditLabel] = useState('');

  const [errors, setErrors] = useState<string[]>([]);
  const [inserting, setInserting] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const res = drawGraphToCanvas(canvas, functions, range, 'rad', points, pointOptions);
    setErrors(res.errors);
  }, [functions, range, points, pointOptions]);

  const addFunction = () => {
    if (functions.length >= 5) return;
    const color = GRAPH_COLORS[functions.length % GRAPH_COLORS.length] ?? GRAPH_COLORS[0];
    setFunctions((prev) => [...prev, { id: createId(), expression: 'sin(x)', color }]);
  };

  const handleAddPoint = () => {
    const x = parseNumberInput(newX);
    const y = parseNumberInput(newY);
    if (x === null || y === null) {
      setPointError('Enter valid x and y values (negatives, decimals, or fractions like -3/2).');
      return;
    }
    const color = GRAPH_COLORS[(points.length + 2) % GRAPH_COLORS.length] ?? GRAPH_COLORS[0];
    const entry: GraphPointEntry = {
      id: createId(),
      x,
      y,
      rawX: newX.trim(),
      rawY: newY.trim(),
      label: newLabel.trim(),
      color,
    };
    setPoints((prev) => [...prev, entry]);
    setNewX('');
    setNewY('');
    setNewLabel('');
    setPointError(null);
  };

  const startEdit = (pt: GraphPointEntry) => {
    setEditingId(pt.id);
    setEditX(pt.rawX);
    setEditY(pt.rawY);
    setEditLabel(pt.label);
    setPointError(null);
  };

  const saveEdit = (id: string) => {
    const x = parseNumberInput(editX);
    const y = parseNumberInput(editY);
    if (x === null || y === null) {
      setPointError('Enter valid x and y values (negatives, decimals, or fractions like -3/2).');
      return;
    }
    setPoints((prev) =>
      prev.map((pt) =>
        pt.id === id
          ? { ...pt, x, y, rawX: editX.trim(), rawY: editY.trim(), label: editLabel.trim() }
          : pt,
      ),
    );
    setEditingId(null);
    setPointError(null);
  };

  const effectiveRange = fitRangeToPoints(range, points);

  const handleInsert = async () => {
    setInserting(true);
    try {
      const rendered = await renderGraphToPngBlob(
        functions,
        range,
        'rad',
        points,
        pointOptions,
      );
      if ('blob' in rendered) {
        const parts = [
          ...functions.map((f) => f.expression.trim()).filter(Boolean),
          ...points.map((p) => formatPointLabel(p, true)),
        ];
        await onInsertGraph(
          rendered.blob,
          rendered.width,
          rendered.height,
          parts.length > 0 ? `Graph: ${parts.join(', ')}` : 'Graph',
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
          height={460}
          className="block h-auto w-full"
          aria-label="Graph preview"
        />
      </div>

      {/* Function expressions */}
      <div className="flex flex-col gap-1.5">
        <p className="m-0 text-xs font-bold text-ink-muted">Functions</p>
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
              onClick={() =>
                setFunctions((prev) => prev.filter((item) => item.id !== fn.id))
              }
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-danger-soft hover:text-danger"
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

      {/* Plot points section */}
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-muted/40 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="m-0 text-xs font-bold text-ink">Plot points</p>
          {points.length > 0 ? (
            <button
              type="button"
              data-testid="graph-points-clear"
              onClick={() => {
                setPoints([]);
                setEditingId(null);
              }}
              className="cursor-pointer text-xs font-bold text-danger hover:underline"
            >
              Clear all
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 items-end gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="flex min-w-0 flex-col gap-0.5 text-xs font-bold text-ink-muted">
            <span>x</span>
            <input
              type="text"
              inputMode="text"
              aria-label="Point x value"
              data-testid="graph-point-x"
              value={newX}
              onChange={(e) => setNewX(e.target.value)}
              placeholder="-3 or 1/2"
              className="min-h-10 w-full min-w-0 rounded-md border border-border bg-surface px-2 text-sm font-normal text-ink"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-0.5 text-xs font-bold text-ink-muted">
            <span>y</span>
            <input
              type="text"
              inputMode="text"
              aria-label="Point y value"
              data-testid="graph-point-y"
              value={newY}
              onChange={(e) => setNewY(e.target.value)}
              placeholder="2.5"
              className="min-h-10 w-full min-w-0 rounded-md border border-border bg-surface px-2 text-sm font-normal text-ink"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-0.5 text-xs font-bold text-ink-muted">
            <span>Name (optional)</span>
            <input
              type="text"
              aria-label="Point name"
              data-testid="graph-point-name"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={nextPointLabel(points)}
              className="min-h-10 w-full min-w-0 rounded-md border border-border bg-surface px-2 text-sm font-normal text-ink"
            />
          </label>
          <Button
            variant="secondary"
            data-testid="graph-add-point-btn"
            onClick={handleAddPoint}
            className="min-h-10 shrink-0 whitespace-nowrap px-3 text-xs"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add point</span>
          </Button>
        </div>

        {pointError ? (
          <p role="alert" className="m-0 text-xs font-bold text-danger">
            {pointError}
          </p>
        ) : null}

        {points.length > 0 ? (
          <>
            <ul className="m-0 flex list-none flex-col gap-1 p-0" data-testid="graph-points-list">
              {points.map((pt) => {
                const editing = editingId === pt.id;
                return (
                  <li
                    key={pt.id}
                    className="flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1.5 text-xs"
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: pt.color }}
                      aria-hidden="true"
                    />
                    {editing ? (
                      <>
                        <input
                          type="text"
                          aria-label="Edit point x"
                          value={editX}
                          onChange={(e) => setEditX(e.target.value)}
                          className="min-h-8 w-16 rounded border border-accent px-1.5 text-xs text-ink"
                        />
                        <input
                          type="text"
                          aria-label="Edit point y"
                          value={editY}
                          onChange={(e) => setEditY(e.target.value)}
                          className="min-h-8 w-16 rounded border border-accent px-1.5 text-xs text-ink"
                        />
                        <input
                          type="text"
                          aria-label="Edit point name"
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          placeholder="Name"
                          className="min-h-8 w-16 rounded border border-accent px-1.5 text-xs text-ink"
                        />
                        <button
                          type="button"
                          aria-label="Save point"
                          onClick={() => saveEdit(pt.id)}
                          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded bg-accent text-on-accent"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel edit"
                          onClick={() => setEditingId(null)}
                          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded border border-border text-ink"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="flex-1 font-bold text-ink">
                          {formatPointLabel(pt, true)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Edit point ${pt.label || `${pt.rawX}, ${pt.rawY}`}`}
                          onClick={() => startEdit(pt)}
                          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-surface-hover hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete point ${pt.label || `${pt.rawX}, ${pt.rawY}`}`}
                          onClick={() =>
                            setPoints((prev) => prev.filter((item) => item.id !== pt.id))
                          }
                          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-wrap gap-3 text-xs font-bold text-ink">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={pointOptions.showCoords}
                  onChange={(e) =>
                    setPointOptions((prev) => ({ ...prev, showCoords: e.target.checked }))
                  }
                />
                <span>Show (x, y) labels</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={pointOptions.connectPoints}
                  onChange={(e) =>
                    setPointOptions((prev) => ({
                      ...prev,
                      connectPoints: e.target.checked,
                      closeShape: e.target.checked ? prev.closeShape : false,
                    }))
                  }
                />
                <span>Join points in order</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  disabled={points.length < 3}
                  checked={pointOptions.closeShape}
                  onChange={(e) =>
                    setPointOptions((prev) => ({
                      ...prev,
                      closeShape: e.target.checked,
                      connectPoints: e.target.checked ? true : prev.connectPoints,
                    }))
                  }
                />
                <span>Close into a shape</span>
              </label>
            </div>
          </>
        ) : null}
      </div>

      {/* Axis range */}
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
            <span>
              {label}
              {effectiveRange[key] !== range[key] ? ` (${effectiveRange[key]})` : ''}
            </span>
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

      {errors.length > 0 ? <p className="m-0 text-xs text-danger">{errors[0]}</p> : null}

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
