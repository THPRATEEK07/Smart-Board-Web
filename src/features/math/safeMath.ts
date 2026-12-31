import { all, create } from 'mathjs';

export type AngleMode = 'deg' | 'rad';

const MAX_EXPRESSION_LENGTH = 200;

// Create an isolated mathjs instance with dangerous/meta functions completely disabled.
// Never uses eval() or new Function().
const safeMath = create(all ?? {}, {});
const limitedEvaluate = safeMath.evaluate.bind(safeMath);
const limitedCompile = safeMath.compile.bind(safeMath);

safeMath.import(
  {
    import: () => {
      throw new Error('Not allowed');
    },
    createUnit: () => {
      throw new Error('Not allowed');
    },
    evaluate: () => {
      throw new Error('Not allowed');
    },
    parse: () => {
      throw new Error('Not allowed');
    },
    simplify: () => {
      throw new Error('Not allowed');
    },
    derivative: () => {
      throw new Error('Not allowed');
    },
    resolve: () => {
      throw new Error('Not allowed');
    },
  },
  { override: true },
);

const FORBIDDEN_PATTERN =
  /(\b(import|createUnit|evaluate|parse|simplify|derivative|resolve|constructor|prototype|__proto__|window|document|globalThis|fetch|process)\b|;|\[|\]|\{|\}|=>)/i;

export type SafeEvalResult =
  | { ok: true; value: number; formatted: string }
  | { ok: false; error: string };

function buildScope(angleMode: AngleMode, extra?: Record<string, number>) {
  const toRad = (v: number) => (angleMode === 'deg' ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (angleMode === 'deg' ? (v * 180) / Math.PI : v);
  return {
    pi: Math.PI,
    e: Math.E,
    sin: (v: number) => Math.sin(toRad(v)),
    cos: (v: number) => Math.cos(toRad(v)),
    tan: (v: number) => Math.tan(toRad(v)),
    asin: (v: number) => fromRad(Math.asin(v)),
    acos: (v: number) => fromRad(Math.acos(v)),
    atan: (v: number) => fromRad(Math.atan(v)),
    sqrt: (v: number) => Math.sqrt(v),
    abs: (v: number) => Math.abs(v),
    ln: (v: number) => Math.log(v),
    log: (v: number) => Math.log10(v),
    exp: (v: number) => Math.exp(v),
    floor: (v: number) => Math.floor(v),
    ceil: (v: number) => Math.ceil(v),
    round: (v: number) => Math.round(v),
    ...extra,
  };
}

function normalizeExpression(raw: string): string {
  return raw
    .trim()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(');
}

export function formatMathNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value) < 1e-12) return '0';
  const rounded = Number(value.toPrecision(10));
  return String(rounded);
}

export function evaluateSafeExpression(
  rawExpression: string,
  angleMode: AngleMode = 'deg',
): SafeEvalResult {
  const expr = normalizeExpression(rawExpression);
  if (!expr) {
    return { ok: false, error: 'Type an expression first.' };
  }
  if (expr.length > MAX_EXPRESSION_LENGTH) {
    return { ok: false, error: 'That expression is too long.' };
  }
  if (FORBIDDEN_PATTERN.test(expr)) {
    return { ok: false, error: 'That expression contains unsupported words or symbols.' };
  }

  try {
    const raw = limitedEvaluate(expr, buildScope(angleMode)) as unknown;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return { ok: false, error: 'Result is not a finite number.' };
    }
    return { ok: true, value: raw, formatted: formatMathNumber(raw) };
  } catch {
    return { ok: false, error: 'Please check the expression syntax.' };
  }
}

export function compileSafeFunction(
  rawExpression: string,
  angleMode: AngleMode = 'rad',
): { ok: true; fn: (x: number) => number } | { ok: false; error: string } {
  const expr = normalizeExpression(rawExpression).replace(/^y\s*=\s*/i, '');
  if (!expr) {
    return { ok: false, error: 'Enter a formula like x^2 or sin(x).' };
  }
  if (expr.length > MAX_EXPRESSION_LENGTH) {
    return { ok: false, error: 'Formula is too long.' };
  }
  if (FORBIDDEN_PATTERN.test(expr)) {
    return { ok: false, error: 'Formula contains unsupported words or symbols.' };
  }

  try {
    const compiled = limitedCompile(expr);
    // Smoke-test at x = 0 or 1 to catch syntax errors early.
    compiled.evaluate(buildScope(angleMode, { x: 1 }));
    return {
      ok: true,
      fn: (x: number) => {
        try {
          const out = compiled.evaluate(buildScope(angleMode, { x })) as unknown;
          return typeof out === 'number' && Number.isFinite(out) ? out : NaN;
        } catch {
          return NaN;
        }
      },
    };
  } catch {
    return { ok: false, error: 'Could not read that formula. Try x^2 - 2 or sin(x).' };
  }
}

/**
 * Converts simple LaTeX formulas into crisp readable Unicode text for board
 * placement and PDF/PNG exports (avoiding tainted foreignObject canvases).
 */
export function latexToReadableMath(latex: string): string {
  return latex
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1) / ($2)')
    .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
    .replace(/\\int_\{([^}]*)\}\^\{([^}]*)\}/g, '∫[$1→$2]')
    .replace(/\\pi/g, 'π')
    .replace(/\\pm/g, '±')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\infty/g, '∞')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\theta/g, 'θ')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\\,|\\;|\\!/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
