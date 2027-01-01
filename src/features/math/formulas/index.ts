import { parseNumberInput } from '../exactFormat';
import type { FormulaDef, FormulaInputValues, FormulaResult, FormulaSolveTarget } from '../formulaTypes';
import { ALGEBRA_FORMULAS } from './algebraFormulas';
import { GEOMETRY_FORMULAS } from './geometryFormulas';
import { SEQUENCE_COORD_FORMULAS } from './sequenceCoordFormulas';
import { STATS_NUMBERS_MONEY_FORMULAS } from './statsNumbersMoneyFormulas';
import { TRIG_FORMULAS } from './trigFormulas';

export const ALL_FORMULAS: readonly FormulaDef[] = [
  ...ALGEBRA_FORMULAS,
  ...SEQUENCE_COORD_FORMULAS,
  ...GEOMETRY_FORMULAS,
  ...TRIG_FORMULAS,
  ...STATS_NUMBERS_MONEY_FORMULAS,
];

export function evaluateFormulaTarget(
  target: FormulaSolveTarget,
  rawValues: FormulaInputValues,
): FormulaResult {
  const numeric: Record<string, number> = {};
  for (const field of target.fields) {
    const text = (rawValues[field.key] ?? '').trim();
    if (!text) {
      return { ok: false, error: `Fill in "${field.label}" to see the answer.` };
    }
    if (field.kind === 'list') continue;
    const parsed = parseNumberInput(text);
    if (parsed === null) {
      return {
        ok: false,
        error: `"${field.label}" must be a valid number or simple fraction (like 3/4).`,
      };
    }
    numeric[field.key] = parsed;
  }
  return target.solve(numeric, rawValues);
}
