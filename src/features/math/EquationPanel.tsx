import katex from 'katex';
import 'katex/dist/katex.min.css';
import { ChevronDown, ChevronUp, ListOrdered, Plus, RotateCcw, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { ALL_FORMULAS, evaluateFormulaTarget } from './formulas';
import { formatFormulaWorkedText } from './formatWorkedSolution';
import {
  FORMULA_CATEGORIES,
  type FormulaCategoryId,
  type FormulaInputValues,
} from './formulaTypes';
import { latexToReadableMath } from './safeMath';

export interface EquationPanelProps {
  onInsertEquation: (text: string) => void;
}

function renderKatexSafe(tex: string): { html: string; error: string | null } {
  try {
    return {
      html: katex.renderToString(tex || ' ', { throwOnError: true, displayMode: true }),
      error: null,
    };
  } catch {
    return {
      html: katex.renderToString(tex || ' ', { throwOnError: false, displayMode: true }),
      error: 'Check your formula brackets or commands.',
    };
  }
}

export function EquationPanel({ onInsertEquation }: EquationPanelProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FormulaCategoryId | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>(ALL_FORMULAS[1]?.id ?? ALL_FORMULAS[0]?.id ?? '');
  const [targetIdByFormula, setTargetIdByFormula] = useState<Record<string, string>>({});
  const [valuesByKey, setValuesByKey] = useState<Record<string, FormulaInputValues>>({});
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [customLatex, setCustomLatex] = useState('x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_FORMULAS.filter((f) => {
      if (category !== 'all' && f.category !== category) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [category, search]);

  const formula =
    ALL_FORMULAS.find((f) => f.id === selectedId) ?? filtered[0] ?? ALL_FORMULAS[0];

  const activeTarget = formula
    ? (formula.targets.find((t) => t.id === targetIdByFormula[formula.id]) ?? formula.targets[0])
    : undefined;

  const stateKey = formula && activeTarget ? `${formula.id}:${activeTarget.id}` : '';
  const currentValues: FormulaInputValues = useMemo(
    () => (stateKey ? (valuesByKey[stateKey] ?? {}) : {}),
    [stateKey, valuesByKey],
  );

  const hasAnyInput = activeTarget
    ? activeTarget.fields.some((field) => (currentValues[field.key] ?? '').trim().length > 0)
    : false;

  const solved = useMemo(() => {
    if (!activeTarget || !hasAnyInput) return null;
    return evaluateFormulaTarget(activeTarget, currentValues);
  }, [activeTarget, currentValues, hasAnyInput]);

  const displayKatex = useMemo(
    () => renderKatexSafe(activeTarget?.latex ?? formula?.latex ?? ''),
    [activeTarget?.latex, formula?.latex],
  );

  const customPreview = useMemo(
    () => (advancedOpen ? renderKatexSafe(customLatex) : null),
    [advancedOpen, customLatex],
  );

  const handleSetField = (key: string, value: string) => {
    if (!stateKey) return;
    setValuesByKey((prev) => ({
      ...prev,
      [stateKey]: { ...(prev[stateKey] ?? {}), [key]: value },
    }));
  };

  const handleTryExample = () => {
    if (!formula) return;
    const exTargetId = formula.example.targetId;
    const key = `${formula.id}:${exTargetId}`;
    setTargetIdByFormula((prev) => ({ ...prev, [formula.id]: exTargetId }));
    setValuesByKey((prev) => ({ ...prev, [key]: { ...formula.example.values } }));
  };

  const handleClear = () => {
    if (!stateKey) return;
    setValuesByKey((prev) => ({ ...prev, [stateKey]: {} }));
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Search + Category filter */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search formulas"
          data-testid="formula-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search formulas (e.g. quadratic, area, sine, interest)…"
          className="min-h-11 w-full rounded-md border border-border bg-surface py-2 pr-3 pl-9 text-sm text-ink focus:border-accent focus:outline-none"
        />
      </div>

      <div
        role="group"
        aria-label="Formula categories"
        className="flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={cn(
            'min-h-9 cursor-pointer rounded-md border px-2.5 text-xs font-bold',
            category === 'all'
              ? 'border-accent bg-accent text-on-accent'
              : 'border-border bg-surface text-ink hover:bg-surface-hover',
          )}
        >
          All
        </button>
        {FORMULA_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={cn(
              'min-h-9 cursor-pointer rounded-md border px-2.5 text-xs font-bold',
              category === cat.id
                ? 'border-accent bg-accent text-on-accent'
                : 'border-border bg-surface text-ink hover:bg-surface-hover',
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Formula picker grid */}
      <div
        role="listbox"
        aria-label="Choose a formula"
        className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto rounded-md border border-border bg-surface-muted/50 p-1.5 sm:grid-cols-2"
      >
        {filtered.length === 0 ? (
          <p className="col-span-full m-0 p-3 text-center text-sm text-ink-muted">
            No formulas match &ldquo;{search}&rdquo;.
          </p>
        ) : (
          filtered.map((item) => {
            const active = formula?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={active}
                data-testid={`formula-option-${item.id}`}
                onClick={() => setSelectedId(item.id)}
                className={cn(
                  'min-h-11 cursor-pointer rounded-md border px-3 py-2 text-left transition-colors',
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-transparent bg-surface text-ink hover:border-border-strong',
                )}
              >
                <span className="block text-sm font-bold leading-tight">{item.name}</span>
                <span className="mt-0.5 block text-xs text-ink-muted">{item.summary}</span>
              </button>
            );
          })
        )}
      </div>

      {/* Active formula solver */}
      {formula && activeTarget ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-base font-bold text-ink">{formula.name}</h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={handleTryExample}
                data-testid="formula-example-btn"
                className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md border border-accent bg-accent-soft px-2.5 text-xs font-bold text-accent hover:bg-accent hover:text-on-accent"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Try an example</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                data-testid="formula-clear-btn"
                className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-bold text-ink hover:bg-surface-hover"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Neat formula preview */}
          <div
            data-testid="equation-preview"
            className="overflow-x-auto rounded-md border border-border bg-surface-muted px-3 py-2 text-center text-ink"
            // KaTeX escapes all input internally; bundled locally with no CDN.
            dangerouslySetInnerHTML={{ __html: displayKatex.html }}
          />

          {/* "Find" selector when multiple targets exist */}
          {formula.targets.length > 1 ? (
            <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
              <span>Find</span>
              <select
                aria-label="Find"
                data-testid="formula-find-select"
                value={activeTarget.id}
                onChange={(e) =>
                  setTargetIdByFormula((prev) => ({
                    ...prev,
                    [formula.id]: e.target.value,
                  }))
                }
                className="min-h-11 rounded-md border border-border bg-surface px-3 text-sm font-bold text-ink focus:border-accent focus:outline-none"
              >
                {formula.targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {/* Labelled input boxes */}
          <div
            className={cn(
              'grid gap-2.5',
              activeTarget.fields.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2',
            )}
          >
            {activeTarget.fields.map((field) => (
              <label key={field.key} className="flex flex-col gap-1 text-xs font-bold text-ink">
                <span>
                  {field.label}
                  {field.unit ? (
                    <span className="ml-1 font-normal text-ink-muted">({field.unit})</span>
                  ) : null}
                </span>
                <input
                  type="text"
                  inputMode={field.kind === 'list' ? 'text' : 'decimal'}
                  aria-label={field.label}
                  data-testid={`formula-field-${field.key}`}
                  value={currentValues[field.key] ?? ''}
                  onChange={(e) => handleSetField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="min-h-11 rounded-md border border-border bg-surface px-3 text-sm font-normal text-ink focus:border-accent focus:outline-none"
                />
              </label>
            ))}
          </div>

          {/* Live answer & steps */}
          {solved ? (
            solved.ok ? (
              <div
                data-testid="formula-result"
                className="rounded-lg border border-accent/40 bg-accent-soft p-3"
              >
                <p className="m-0 text-xs font-bold uppercase tracking-wide text-accent">
                  Answer
                </p>
                <p className="m-0 mt-0.5 text-xl font-bold text-ink">{solved.answer}</p>
                {solved.secondary ? (
                  <p className="m-0 mt-1 text-xs font-bold text-ink-muted">
                    {solved.secondary}
                  </p>
                ) : null}
                <ol className="m-0 mt-2.5 flex list-decimal flex-col gap-1 border-t border-accent/20 pt-2 pl-5 text-xs text-ink">
                  {solved.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    variant="primary"
                    onClick={() => onInsertEquation(`${formula.name}: ${solved.answer}`)}
                    className="w-full"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add to page</span>
                  </Button>
                  <Button
                    variant="secondary"
                    data-testid="formula-add-with-steps-btn"
                    onClick={() =>
                      onInsertEquation(
                        formatFormulaWorkedText(formula, activeTarget, currentValues, solved),
                      )
                    }
                    className="w-full"
                  >
                    <ListOrdered className="h-4 w-4" aria-hidden="true" />
                    <span>Add with steps</span>
                  </Button>
                </div>
              </div>
            ) : (
              <p
                role="alert"
                data-testid="formula-error"
                className="m-0 rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-sm font-bold text-danger"
              >
                {solved.error}
              </p>
            )
          ) : (
            <p className="m-0 text-center text-xs text-ink-muted">
              Fill in the boxes above or tap <strong>Try an example</strong> to see the answer and steps.
            </p>
          )}
        </div>
      ) : null}

      {/* Advanced LaTeX editor tucked away cleanly */}
      <div className="rounded-md border border-border bg-surface">
        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((open) => !open)}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between px-3 text-sm font-bold text-ink-muted hover:text-ink"
        >
          <span>Write my own equation (advanced)</span>
          {advancedOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {advancedOpen ? (
          <div className="flex flex-col gap-2.5 border-t border-border p-3">
            <label className="flex flex-col gap-1 text-xs font-bold text-ink">
              <span>Equation (LaTeX)</span>
              <textarea
                aria-label="Equation LaTeX input"
                data-testid="equation-input"
                rows={2}
                value={customLatex}
                onChange={(e) => setCustomLatex(e.target.value)}
                placeholder="e.g. a^2 + b^2 = c^2"
                className="rounded-md border border-border bg-surface p-2.5 font-mono text-sm font-normal text-ink focus:border-accent focus:outline-none"
              />
            </label>
            {customPreview ? (
              <div
                className="min-h-16 overflow-x-auto rounded-md border border-border bg-surface-muted p-2.5 text-center text-ink"
                dangerouslySetInnerHTML={{ __html: customPreview.html }}
              />
            ) : null}
            {customPreview?.error ? (
              <p className="m-0 text-xs text-warning">{customPreview.error}</p>
            ) : null}
            <Button
              variant="primary"
              disabled={!customLatex.trim()}
              onClick={() => onInsertEquation(latexToReadableMath(customLatex))}
              className="w-full"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add equation to page</span>
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
