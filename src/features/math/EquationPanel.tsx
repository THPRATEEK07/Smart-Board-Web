import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../../shared/ui';
import { latexToReadableMath } from './safeMath';

export interface EquationPanelProps {
  onInsertEquation: (text: string) => void;
}

const TEMPLATES = [
  { label: 'Quadratic', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
  { label: 'Pythagoras', latex: 'a^2 + b^2 = c^2' },
  { label: 'Circle area', latex: 'A = \\pi r^2' },
  { label: 'Fraction', latex: '\\frac{a + b}{c}' },
  { label: 'Integral', latex: '\\int_{0}^{1} x^2 \\, dx = \\frac{1}{3}' },
  { label: 'Square root', latex: '\\sqrt{x + y}' },
] as const;

export function EquationPanel({ onInsertEquation }: EquationPanelProps) {
  const [latex, setLatex] = useState('x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');

  const rendered = useMemo(() => {
    try {
      return {
        html: katex.renderToString(latex || ' ', {
          throwOnError: true,
          displayMode: true,
        }),
        error: null as string | null,
      };
    } catch {
      return {
        html: katex.renderToString(latex || ' ', {
          throwOnError: false,
          displayMode: true,
        }),
        error: 'Check your formula brackets or commands.',
      };
    }
  }, [latex]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => setLatex(tpl.latex)}
            className="min-h-8 cursor-pointer rounded-md border border-border bg-surface px-2.5 text-xs font-bold text-ink hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-sm font-bold text-ink">
        <span>Equation</span>
        <textarea
          aria-label="Equation LaTeX input"
          data-testid="equation-input"
          rows={2}
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          placeholder="e.g. a^2 + b^2 = c^2"
          className="rounded-md border border-border bg-surface p-2.5 font-mono text-sm font-normal text-ink focus:border-accent focus:outline-none"
        />
      </label>

      <div
        data-testid="equation-preview"
        className="min-h-20 overflow-x-auto rounded-md border border-border bg-surface-muted p-3 text-center text-ink"
        // KaTeX escapes all user input internally; bundled locally with no CDN.
        dangerouslySetInnerHTML={{ __html: rendered.html }}
      />

      {rendered.error ? (
        <p className="m-0 text-xs text-warning">{rendered.error}</p>
      ) : null}

      <Button
        variant="primary"
        disabled={!latex.trim()}
        onClick={() => onInsertEquation(latexToReadableMath(latex))}
        className="w-full"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Add equation to page</span>
      </Button>
    </div>
  );
}
