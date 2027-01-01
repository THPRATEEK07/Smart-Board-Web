import type {
  FormulaDef,
  FormulaInputValues,
  FormulaSolveTarget,
  FormulaSuccess,
} from './formulaTypes';
import { latexToReadableMath } from './safeMath';

/**
 * Formats a clean, plain-text formula from a target's LaTeX for placing onto the board.
 */
export function readableFormulaLatex(latex: string): string {
  return latexToReadableMath(
    latex
      .replace(/\\begin\{cases\}/g, '')
      .replace(/\\end\{cases\}/g, '')
      .replace(/\\\\/g, '  ;  ')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\left|\\right/g, '')
      .replace(/\\sqrt\[3\]\{([^}]*)\}/g, '∛($1)')
      .replace(/\\log_([a-zA-Z0-9])/g, 'log_$1')
      .replace(/\^\{([^}]*)\}/g, '^($1)')
      .replace(/\\sin\^\{?-1\}?/g, 'sin⁻¹')
      .replace(/\\cos\^\{?-1\}?/g, 'cos⁻¹')
      .replace(/\\tan\^\{?-1\}?/g, 'tan⁻¹')
      .replace(/\\bar\{x\}/g, 'x̄')
      .replace(/\\sum/g, 'Σ')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\iff/g, '⇔')
      .replace(/\\rightarrow/g, '→')
      .replace(/\\quad/g, '  ')
      .replace(/\\circ/g, '∘')
      .replace(/\\gcd/g, 'HCF')
      .replace(/\\frac\{1\}\{2\}/g, '½')
      .replace(/\\frac\{1\}\{3\}/g, '⅓')
      .replace(/\\frac\{4\}\{3\}/g, '4/3'),
  );
}

/**
 * Builds the complete text placed onto the board when a teacher clicks
 * "Add with steps". Always includes:
 *   1. Heading (formula name + Find target if multiple exist)
 *   2. Formula
 *   3. Values entered (with units when defined)
 *   4. Every solving step (numbered)
 *   5. Optional note (e.g. ambiguous case, repeated/complex root)
 *   6. Final answer
 */
export function formatFormulaWorkedText(
  formula: Pick<FormulaDef, 'name' | 'targets'>,
  target: Pick<FormulaSolveTarget, 'label' | 'latex' | 'fields'>,
  rawValues: FormulaInputValues,
  solved: FormulaSuccess,
): string {
  const heading =
    formula.targets.length > 1 ? `${formula.name} — ${target.label}` : formula.name;
  const formulaLine = `Formula: ${readableFormulaLatex(target.latex)}`;
  const valuesPart = target.fields
    .map((f) => {
      const val = (rawValues[f.key] ?? '').trim();
      const unit = f.unit ? ` ${f.unit}` : '';
      return `${f.label} = ${val}${unit}`;
    })
    .join(', ');
  const valuesLine = `Values: ${valuesPart}`;
  const stepLines = solved.steps.map((step, idx) => `${idx + 1}. ${step}`);
  const lines = [heading, formulaLine, valuesLine, ...stepLines];
  if (solved.secondary) {
    lines.push(`Note: ${solved.secondary}`);
  }
  lines.push(`Answer: ${solved.answer}`);
  return lines.join('\n');
}
