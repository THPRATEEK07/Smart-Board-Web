import { Delete, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { evaluateSafeExpression, type AngleMode } from './safeMath';

export interface CalculatorPanelProps {
  onInsertText?: (text: string) => void;
}

const KEYS = [
  'sin(', 'cos(', 'tan(', '√(',
  '(', ')', '^', '÷',
  '7', '8', '9', '×',
  '4', '5', '6', '−',
  '1', '2', '3', '+',
  '0', '.', 'π', '=',
] as const;

export function CalculatorPanel({ onInsertText }: CalculatorPanelProps) {
  const [expr, setExpr] = useState('');
  const [angleMode, setAngleMode] = useState<AngleMode>('deg');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ expr: string; ans: string }>>([]);

  const runEval = () => {
    const res = evaluateSafeExpression(expr, angleMode);
    if (!res.ok) {
      setError(res.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(res.formatted);
    setHistory((prev) => [{ expr, ans: res.formatted }, ...prev].slice(0, 6));
  };

  const handleKey = (key: string) => {
    if (key === '=') {
      runEval();
      return;
    }
    setError(null);
    setExpr((prev) => prev + key);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="Angle unit">
          <button
            type="button"
            aria-pressed={angleMode === 'deg'}
            onClick={() => setAngleMode('deg')}
            className={cn(
              'min-h-9 cursor-pointer rounded-md border px-3 text-xs font-bold',
              angleMode === 'deg'
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink',
            )}
          >
            DEG
          </button>
          <button
            type="button"
            aria-pressed={angleMode === 'rad'}
            onClick={() => setAngleMode('rad')}
            className={cn(
              'min-h-9 cursor-pointer rounded-md border px-3 text-xs font-bold',
              angleMode === 'rad'
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink',
            )}
          >
            RAD
          </button>
        </div>

        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Backspace"
            onClick={() => setExpr((prev) => prev.slice(0, -1))}
            className="inline-flex min-h-9 cursor-pointer items-center rounded-md border border-border px-2.5 text-xs font-bold text-ink hover:bg-surface-hover"
          >
            <Delete className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setExpr('');
              setResult(null);
              setError(null);
            }}
            className="min-h-9 cursor-pointer rounded-md border border-border px-2.5 text-xs font-bold text-ink hover:bg-surface-hover"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="rounded-md border border-border bg-surface-muted p-2.5">
        <input
          type="text"
          aria-label="Calculator expression"
          data-testid="calc-input"
          value={expr}
          onChange={(e) => {
            setExpr(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              runEval();
            }
          }}
          placeholder="e.g. sin(30) + 2^3"
          className="w-full border-0 bg-transparent text-right text-lg font-bold text-ink outline-none"
        />
        {result !== null ? (
          <p
            data-testid="calc-result"
            className="m-0 mt-1 text-right text-2xl font-bold text-accent"
          >
            = {result}
          </p>
        ) : null}
        {error ? <p className="m-0 mt-1 text-right text-xs text-danger">{error}</p> : null}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => handleKey(key)}
            className={cn(
              'min-h-11 cursor-pointer rounded-md border text-base font-bold',
              key === '='
                ? 'border-accent bg-accent text-on-accent hover:bg-accent-hover'
                : 'border-border bg-surface text-ink hover:bg-surface-hover',
            )}
          >
            {key}
          </button>
        ))}
      </div>

      {result !== null && onInsertText ? (
        <Button
          variant="secondary"
          onClick={() => onInsertText(`${expr} = ${result}`)}
          className="w-full"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add result to page</span>
        </Button>
      ) : null}

      {history.length > 0 ? (
        <ul className="m-0 flex max-h-24 list-none flex-col gap-1 overflow-y-auto border-t border-border pt-2 p-0 text-xs text-ink-muted">
          {history.map((item, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  setExpr(item.expr);
                  setResult(item.ans);
                }}
                className="w-full cursor-pointer border-0 bg-transparent p-0 text-left hover:text-ink"
              >
                {item.expr} = <strong>{item.ans}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
