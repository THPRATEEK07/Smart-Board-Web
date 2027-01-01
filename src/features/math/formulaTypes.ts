export type FormulaCategoryId =
  | 'algebra'
  | 'sequences'
  | 'coordinate'
  | 'geometry'
  | 'trigonometry'
  | 'statistics'
  | 'numbers'
  | 'money-science';

export interface FormulaCategory {
  id: FormulaCategoryId;
  label: string;
}

export const FORMULA_CATEGORIES: readonly FormulaCategory[] = [
  { id: 'algebra', label: 'Algebra' },
  { id: 'sequences', label: 'Sequences' },
  { id: 'coordinate', label: 'Coordinate' },
  { id: 'geometry', label: 'Geometry' },
  { id: 'trigonometry', label: 'Trigonometry' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'numbers', label: 'Numbers' },
  { id: 'money-science', label: 'Money & Science' },
] as const;

export interface FormulaField {
  key: string;
  label: string;
  placeholder?: string;
  unit?: string;
  kind?: 'number' | 'integer' | 'list';
}

export type FormulaSuccess = {
  ok: true;
  answer: string;
  secondary?: string;
  steps: string[];
};

export type FormulaError = {
  ok: false;
  error: string;
};

export type FormulaResult = FormulaSuccess | FormulaError;

export type FormulaInputValues = Record<string, string>;

export interface FormulaSolveTarget {
  id: string;
  label: string;
  latex: string;
  fields: readonly FormulaField[];
  solve: (values: Record<string, number>, raw: FormulaInputValues) => FormulaResult;
}

export interface FormulaDef {
  id: string;
  name: string;
  category: FormulaCategoryId;
  summary: string;
  latex: string;
  keywords: readonly string[];
  targets: readonly FormulaSolveTarget[];
  example: {
    targetId: string;
    values: FormulaInputValues;
  };
}

export function reqNum(values: Record<string, number>, key: string): number {
  return values[key] ?? NaN;
}
