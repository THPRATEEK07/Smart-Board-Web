import {
  EPS,
  formatDecimal,
  formatExactOrDecimal,
  gcdInt,
  simplifyFraction,
  simplifyIntegerSqrt,
} from '../exactFormat';
import { reqNum, type FormulaDef } from '../formulaTypes';

function formatSignedTerm(value: number, suffix: string): string {
  const abs = formatDecimal(Math.abs(value), 4);
  return value < 0 ? `− ${abs}${suffix}` : `+ ${abs}${suffix}`;
}

function formatRadical(radicand: number): { text: string; isExact: boolean } {
  const r = Math.abs(radicand);
  if (Math.abs(r - Math.round(r)) < 1e-8 && r <= 1_000_000) {
    const { outside, inside } = simplifyIntegerSqrt(Math.round(r));
    if (inside === 0) return { text: '0', isExact: true };
    if (inside === 1) return { text: String(outside), isExact: true };
    return {
      text: outside === 1 ? `√${inside}` : `${outside}√${inside}`,
      isExact: true,
    };
  }
  return { text: formatDecimal(Math.sqrt(r), 4), isExact: false };
}

export const ALGEBRA_FORMULAS: readonly FormulaDef[] = [
  {
    id: 'linear-equation',
    name: 'Linear equation',
    category: 'algebra',
    summary: 'Solve ax + b = c for any missing value.',
    latex: 'ax + b = c',
    keywords: ['linear', 'solve', 'x', 'equation', 'algebra'],
    example: { targetId: 'x', values: { a: '2', b: '3', c: '11' } },
    targets: [
      {
        id: 'x',
        label: 'x',
        latex: 'x = \\frac{c - b}{a}',
        fields: [
          { key: 'a', label: 'a (number with x)', placeholder: 'e.g. 2' },
          { key: 'b', label: 'b (added number)', placeholder: 'e.g. 3' },
          { key: 'c', label: 'c (right-hand side)', placeholder: 'e.g. 11' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const c = reqNum(v, 'c');
          if (Math.abs(a) < EPS) {
            if (Math.abs(b - c) < EPS) {
              return {
                ok: true,
                answer: 'Infinite solutions (every x works)',
                steps: [
                  'Equation: ax + b = c',
                  `Put values in: 0·x + ${formatDecimal(b)} = ${formatDecimal(c)}`,
                  'Both sides are always equal, so any number x is a solution.',
                ],
              };
            }
            return {
              ok: false,
              error: 'Cannot divide by zero: a is 0, so there is no solution.',
            };
          }
          const diff = c - b;
          const x = diff / a;
          return {
            ok: true,
            answer: `x = ${formatExactOrDecimal(x)}`,
            steps: [
              'Formula: x = (c − b) / a',
              `Put values in: x = (${formatDecimal(c)} − ${formatDecimal(b)}) / ${formatDecimal(a)} = ${formatDecimal(diff)} / ${formatDecimal(a)}`,
              `Result: x = ${formatExactOrDecimal(x)}`,
            ],
          };
        },
      },
      {
        id: 'a',
        label: 'a',
        latex: 'a = \\frac{c - b}{x}',
        fields: [
          { key: 'x', label: 'x', placeholder: 'e.g. 4' },
          { key: 'b', label: 'b', placeholder: 'e.g. 3' },
          { key: 'c', label: 'c', placeholder: 'e.g. 11' },
        ],
        solve: (v) => {
          const x = reqNum(v, 'x');
          const b = reqNum(v, 'b');
          const c = reqNum(v, 'c');
          if (Math.abs(x) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: x must not be 0.' };
          }
          const a = (c - b) / x;
          return {
            ok: true,
            answer: `a = ${formatExactOrDecimal(a)}`,
            steps: [
              'Formula: a = (c − b) / x',
              `Put values in: a = (${formatDecimal(c)} − ${formatDecimal(b)}) / ${formatDecimal(x)}`,
              `Result: a = ${formatExactOrDecimal(a)}`,
            ],
          };
        },
      },
      {
        id: 'b',
        label: 'b',
        latex: 'b = c - ax',
        fields: [
          { key: 'a', label: 'a', placeholder: 'e.g. 2' },
          { key: 'x', label: 'x', placeholder: 'e.g. 4' },
          { key: 'c', label: 'c', placeholder: 'e.g. 11' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const x = reqNum(v, 'x');
          const c = reqNum(v, 'c');
          const b = c - a * x;
          return {
            ok: true,
            answer: `b = ${formatExactOrDecimal(b)}`,
            steps: [
              'Formula: b = c − ax',
              `Put values in: b = ${formatDecimal(c)} − (${formatDecimal(a)} × ${formatDecimal(x)})`,
              `Result: b = ${formatExactOrDecimal(b)}`,
            ],
          };
        },
      },
      {
        id: 'c',
        label: 'c',
        latex: 'c = ax + b',
        fields: [
          { key: 'a', label: 'a', placeholder: 'e.g. 2' },
          { key: 'x', label: 'x', placeholder: 'e.g. 4' },
          { key: 'b', label: 'b', placeholder: 'e.g. 3' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const x = reqNum(v, 'x');
          const b = reqNum(v, 'b');
          const c = a * x + b;
          return {
            ok: true,
            answer: `c = ${formatExactOrDecimal(c)}`,
            steps: [
              'Formula: c = ax + b',
              `Put values in: c = (${formatDecimal(a)} × ${formatDecimal(x)}) + ${formatDecimal(b)}`,
              `Result: c = ${formatExactOrDecimal(c)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'quadratic-equation',
    name: 'Quadratic equation',
    category: 'algebra',
    summary: 'Real, repeated, and complex roots of ax² + bx + c = 0.',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    keywords: ['quadratic', 'roots', 'discriminant', 'x^2', 'complex'],
    example: { targetId: 'roots', values: { a: '1', b: '-5', c: '6' } },
    targets: [
      {
        id: 'roots',
        label: 'Roots (x)',
        latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
        fields: [
          { key: 'a', label: 'a (number with x²)', placeholder: 'e.g. 1' },
          { key: 'b', label: 'b (number with x)', placeholder: 'e.g. -5' },
          { key: 'c', label: 'c (constant number)', placeholder: 'e.g. 6' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const c = reqNum(v, 'c');
          if (Math.abs(a) < EPS) {
            if (Math.abs(b) < EPS) {
              return {
                ok: false,
                error: 'Both a and b are 0 — this is not an equation in x.',
              };
            }
            const x = -c / b;
            return {
              ok: true,
              answer: `x = ${formatExactOrDecimal(x)}`,
              secondary: 'Because a = 0, this is a linear equation.',
              steps: [
                'Equation becomes linear: bx + c = 0',
                `x = −(${formatDecimal(c)}) / ${formatDecimal(b)}`,
                `Result: x = ${formatExactOrDecimal(x)}`,
              ],
            };
          }
          const d = b * b - 4 * a * c;
          const denom = 2 * a;
          const baseSteps = [
            'Formula: x = (−b ± √(b² − 4ac)) / (2a)',
            `Discriminant: Δ = (${formatDecimal(b)})² − 4(${formatDecimal(a)})(${formatDecimal(c)}) = ${formatDecimal(d)}`,
          ];

          if (Math.abs(d) < EPS) {
            const x = -b / denom;
            return {
              ok: true,
              answer: `x = ${formatExactOrDecimal(x)} (repeated root)`,
              secondary: 'Δ = 0, so both roots are equal.',
              steps: [
                ...baseSteps,
                `Put values in: x = −(${formatDecimal(b)}) / ${formatDecimal(denom)}`,
                `Result: x = ${formatExactOrDecimal(x)} (repeated root)`,
              ],
            };
          }

          if (d > 0) {
            const sqrtD = Math.sqrt(d);
            const r1 = (-b + sqrtD) / denom;
            const r2 = (-b - sqrtD) / denom;
            const rad = formatRadical(d);
            return {
              ok: true,
              answer: `x = ${formatExactOrDecimal(r1)} or x = ${formatExactOrDecimal(r2)}`,
              secondary: rad.isExact
                ? `Exact: (${formatDecimal(-b)} ± ${rad.text}) / ${formatDecimal(denom)}`
                : undefined,
              steps: [
                ...baseSteps,
                `Put values in: x = (${formatDecimal(-b)} ± ${rad.text}) / ${formatDecimal(denom)}`,
                `Result: x₁ = ${formatDecimal(r1)}, x₂ = ${formatDecimal(r2)}`,
              ],
            };
          }

          // Complex roots: Δ < 0
          const realPart = -b / denom;
          const imagPart = Math.sqrt(-d) / Math.abs(denom);
          const rad = formatRadical(-d);
          const realStr = formatDecimal(realPart, 4);
          const imagStr = formatDecimal(imagPart, 4);
          const complexStr =
            Math.abs(realPart) < EPS
              ? `±${imagStr}i`
              : `${realStr} ± ${imagStr}i`;
          return {
            ok: true,
            answer: `x = ${complexStr}`,
            secondary: 'Δ < 0, so there are two complex roots (no real roots).',
            steps: [
              ...baseSteps,
              `Since Δ < 0, √(${formatDecimal(d)}) = ${rad.text}i`,
              `Divide by 2a = ${formatDecimal(denom)}: x = ${complexStr}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'simultaneous-equations',
    name: 'Two simultaneous equations',
    category: 'algebra',
    summary: 'Solve a₁x + b₁y = c₁ and a₂x + b₂y = c₂.',
    latex: '\\begin{cases}a_1x + b_1y = c_1 \\\\ a_2x + b_2y = c_2\\end{cases}',
    keywords: ['simultaneous', 'system', 'linear', 'two', 'x', 'y'],
    example: {
      targetId: 'xy',
      values: { a1: '2', b1: '1', c1: '7', a2: '1', b2: '-1', c2: '2' },
    },
    targets: [
      {
        id: 'xy',
        label: 'x and y',
        latex: 'D = a_1b_2 - a_2b_1',
        fields: [
          { key: 'a1', label: 'a₁ (1st x)', placeholder: 'e.g. 2' },
          { key: 'b1', label: 'b₁ (1st y)', placeholder: 'e.g. 1' },
          { key: 'c1', label: 'c₁ (1st answer)', placeholder: 'e.g. 7' },
          { key: 'a2', label: 'a₂ (2nd x)', placeholder: 'e.g. 1' },
          { key: 'b2', label: 'b₂ (2nd y)', placeholder: 'e.g. -1' },
          { key: 'c2', label: 'c₂ (2nd answer)', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const a1 = reqNum(v, 'a1');
          const b1 = reqNum(v, 'b1');
          const c1 = reqNum(v, 'c1');
          const a2 = reqNum(v, 'a2');
          const b2 = reqNum(v, 'b2');
          const c2 = reqNum(v, 'c2');
          const det = a1 * b2 - a2 * b1;
          const detX = c1 * b2 - c2 * b1;
          const detY = a1 * c2 - a2 * c1;
          if (Math.abs(det) < EPS) {
            if (Math.abs(detX) < EPS && Math.abs(detY) < EPS) {
              return {
                ok: true,
                answer: 'Infinite solutions (same line)',
                steps: [
                  `D = (${formatDecimal(a1)})(${formatDecimal(b2)}) − (${formatDecimal(a2)})(${formatDecimal(b1)}) = 0`,
                  'Both equations represent the exact same line.',
                ],
              };
            }
            return {
              ok: false,
              error: 'No solution: the two lines are parallel and never cross.',
            };
          }
          const x = detX / det;
          const y = detY / det;
          return {
            ok: true,
            answer: `x = ${formatExactOrDecimal(x)}, y = ${formatExactOrDecimal(y)}`,
            steps: [
              `D = a₁b₂ − a₂b₁ = (${formatDecimal(a1)})(${formatDecimal(b2)}) − (${formatDecimal(a2)})(${formatDecimal(b1)}) = ${formatDecimal(det)}`,
              `x = (c₁b₂ − c₂b₁) / D = ${formatDecimal(detX)} / ${formatDecimal(det)} = ${formatDecimal(x)}`,
              `y = (a₁c₂ − a₂c₁) / D = ${formatDecimal(detY)} / ${formatDecimal(det)} = ${formatDecimal(y)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'percentage',
    name: 'Percentage',
    category: 'algebra',
    summary: 'Find part, percentage, or whole.',
    latex: '\\text{Part} = \\frac{P}{100} \\times \\text{Whole}',
    keywords: ['percent', 'percentage', '%', 'part', 'whole'],
    example: { targetId: 'part', values: { percent: '25', whole: '80' } },
    targets: [
      {
        id: 'part',
        label: 'Part',
        latex: '\\text{Part} = \\frac{P}{100} \\times W',
        fields: [
          { key: 'percent', label: 'Percentage', unit: '%', placeholder: 'e.g. 25' },
          { key: 'whole', label: 'Whole', placeholder: 'e.g. 80' },
        ],
        solve: (v) => {
          const p = reqNum(v, 'percent');
          const w = reqNum(v, 'whole');
          const part = (p / 100) * w;
          return {
            ok: true,
            answer: formatExactOrDecimal(part),
            steps: [
              'Formula: Part = (Percent / 100) × Whole',
              `Put values in: (${formatDecimal(p)} / 100) × ${formatDecimal(w)}`,
              `Result: ${formatExactOrDecimal(part)}`,
            ],
          };
        },
      },
      {
        id: 'percent',
        label: 'Percent (%)',
        latex: 'P = \\frac{\\text{Part}}{W} \\times 100',
        fields: [
          { key: 'part', label: 'Part', placeholder: 'e.g. 20' },
          { key: 'whole', label: 'Whole', placeholder: 'e.g. 80' },
        ],
        solve: (v) => {
          const part = reqNum(v, 'part');
          const w = reqNum(v, 'whole');
          if (Math.abs(w) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: Whole must not be 0.' };
          }
          const p = (part / w) * 100;
          return {
            ok: true,
            answer: `${formatDecimal(p)}%`,
            steps: [
              'Formula: Percent = (Part / Whole) × 100',
              `Put values in: (${formatDecimal(part)} / ${formatDecimal(w)}) × 100`,
              `Result: ${formatDecimal(p)}%`,
            ],
          };
        },
      },
      {
        id: 'whole',
        label: 'Whole',
        latex: 'W = \\frac{\\text{Part} \\times 100}{P}',
        fields: [
          { key: 'part', label: 'Part', placeholder: 'e.g. 20' },
          { key: 'percent', label: 'Percentage', unit: '%', placeholder: 'e.g. 25' },
        ],
        solve: (v) => {
          const part = reqNum(v, 'part');
          const p = reqNum(v, 'percent');
          if (Math.abs(p) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: Percentage must not be 0.' };
          }
          const w = (part * 100) / p;
          return {
            ok: true,
            answer: formatExactOrDecimal(w),
            steps: [
              'Formula: Whole = (Part × 100) / Percent',
              `Put values in: (${formatDecimal(part)} × 100) / ${formatDecimal(p)}`,
              `Result: ${formatExactOrDecimal(w)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'ratio',
    name: 'Ratio & proportion',
    category: 'algebra',
    summary: 'Divide a total in a : b, simplify, or solve a : b = c : x.',
    latex: 'a : b = c : x',
    keywords: ['ratio', 'proportion', 'share', 'simplify'],
    example: { targetId: 'share', values: { total: '120', a: '2', b: '3' } },
    targets: [
      {
        id: 'share',
        label: 'Share total in a : b',
        latex: '\\text{Share}_1 = \\frac{a}{a+b}T,\\; \\text{Share}_2 = \\frac{b}{a+b}T',
        fields: [
          { key: 'total', label: 'Total amount', placeholder: 'e.g. 120' },
          { key: 'a', label: 'First ratio part (a)', placeholder: 'e.g. 2' },
          { key: 'b', label: 'Second ratio part (b)', placeholder: 'e.g. 3' },
        ],
        solve: (v) => {
          const total = reqNum(v, 'total');
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          if (a < 0 || b < 0) {
            return { ok: false, error: 'Ratio parts must be 0 or greater.' };
          }
          if (Math.abs(a + b) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: a + b must be greater than 0.' };
          }
          const sum = a + b;
          const s1 = (a / sum) * total;
          const s2 = (b / sum) * total;
          return {
            ok: true,
            answer: `${formatDecimal(s1)} and ${formatDecimal(s2)}`,
            steps: [
              `Total parts: a + b = ${formatDecimal(a)} + ${formatDecimal(b)} = ${formatDecimal(sum)}`,
              `First share: (${formatDecimal(a)} / ${formatDecimal(sum)}) × ${formatDecimal(total)} = ${formatDecimal(s1)}`,
              `Second share: (${formatDecimal(b)} / ${formatDecimal(sum)}) × ${formatDecimal(total)} = ${formatDecimal(s2)}`,
            ],
          };
        },
      },
      {
        id: 'proportion',
        label: 'Missing x (a:b = c:x)',
        latex: 'x = \\frac{b \\times c}{a}',
        fields: [
          { key: 'a', label: 'a', placeholder: 'e.g. 2' },
          { key: 'b', label: 'b', placeholder: 'e.g. 5' },
          { key: 'c', label: 'c', placeholder: 'e.g. 6' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const c = reqNum(v, 'c');
          if (Math.abs(a) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: a must not be 0.' };
          }
          const x = (b * c) / a;
          return {
            ok: true,
            answer: `x = ${formatExactOrDecimal(x)}`,
            steps: [
              'Formula: x = (b × c) / a',
              `Put values in: x = (${formatDecimal(b)} × ${formatDecimal(c)}) / ${formatDecimal(a)}`,
              `Result: x = ${formatExactOrDecimal(x)}`,
            ],
          };
        },
      },
      {
        id: 'simplify',
        label: 'Simplify a : b',
        latex: 'a : b \\rightarrow \\frac{a}{\\gcd} : \\frac{b}{\\gcd}',
        fields: [
          { key: 'a', label: 'a (whole number)', kind: 'integer', placeholder: 'e.g. 12' },
          { key: 'b', label: 'b (whole number)', kind: 'integer', placeholder: 'e.g. 18' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          if (!Number.isInteger(a) || !Number.isInteger(b)) {
            return { ok: false, error: 'Enter whole numbers to simplify a ratio.' };
          }
          if (a === 0 && b === 0) {
            return { ok: false, error: '0 : 0 cannot be simplified.' };
          }
          const g = gcdInt(a, b) || 1;
          const s = simplifyFraction(a, b);
          return {
            ok: true,
            answer: `${a / g} : ${b / g}`,
            secondary: s.den !== 0 ? `As fraction: ${s.num}/${s.den}` : undefined,
            steps: [
              `HCF of ${Math.abs(a)} and ${Math.abs(b)} is ${g}.`,
              `Divide both parts by ${g}: ${a / g} : ${b / g}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'laws-of-indices',
    name: 'Laws of indices',
    category: 'algebra',
    summary: 'Multiply, divide, or raise powers with the same base.',
    latex: 'a^m \\times a^n = a^{m+n}',
    keywords: ['indices', 'exponents', 'power', 'laws'],
    example: { targetId: 'multiply', values: { a: '2', m: '3', n: '4' } },
    targets: [
      {
        id: 'multiply',
        label: 'Multiply (aᵐ × aⁿ)',
        latex: 'a^m \\times a^n = a^{m+n}',
        fields: [
          { key: 'a', label: 'Base (a)', placeholder: 'e.g. 2' },
          { key: 'm', label: 'First power (m)', placeholder: 'e.g. 3' },
          { key: 'n', label: 'Second power (n)', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const m = reqNum(v, 'm');
          const n = reqNum(v, 'n');
          const exp = m + n;
          if (Math.abs(a) < EPS && exp < 0) {
            return { ok: false, error: 'Cannot divide by zero: 0 raised to a negative power.' };
          }
          const val = a ** exp;
          if (!Number.isFinite(val)) {
            return { ok: false, error: 'That result is too large to display cleanly.' };
          }
          return {
            ok: true,
            answer: `${formatDecimal(a)}^${formatDecimal(exp)} = ${formatExactOrDecimal(val)}`,
            steps: [
              'Rule: aᵐ × aⁿ = a^(m + n)',
              `Add powers: ${formatDecimal(m)} + ${formatDecimal(n)} = ${formatDecimal(exp)}`,
              `Result: ${formatDecimal(a)}^${formatDecimal(exp)} = ${formatExactOrDecimal(val)}`,
            ],
          };
        },
      },
      {
        id: 'divide',
        label: 'Divide (aᵐ ÷ aⁿ)',
        latex: '\\frac{a^m}{a^n} = a^{m-n}',
        fields: [
          { key: 'a', label: 'Base (a)', placeholder: 'e.g. 2' },
          { key: 'm', label: 'Top power (m)', placeholder: 'e.g. 5' },
          { key: 'n', label: 'Bottom power (n)', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const m = reqNum(v, 'm');
          const n = reqNum(v, 'n');
          if (Math.abs(a) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: base a must not be 0.' };
          }
          const exp = m - n;
          const val = a ** exp;
          if (!Number.isFinite(val)) {
            return { ok: false, error: 'That result is too large to display cleanly.' };
          }
          return {
            ok: true,
            answer: `${formatDecimal(a)}^${formatDecimal(exp)} = ${formatExactOrDecimal(val)}`,
            steps: [
              'Rule: aᵐ ÷ aⁿ = a^(m − n)',
              `Subtract powers: ${formatDecimal(m)} − ${formatDecimal(n)} = ${formatDecimal(exp)}`,
              `Result: ${formatDecimal(a)}^${formatDecimal(exp)} = ${formatExactOrDecimal(val)}`,
            ],
          };
        },
      },
      {
        id: 'power',
        label: 'Power of power (aᵐ)ⁿ',
        latex: '(a^m)^n = a^{m \\times n}',
        fields: [
          { key: 'a', label: 'Base (a)', placeholder: 'e.g. 2' },
          { key: 'm', label: 'Inner power (m)', placeholder: 'e.g. 3' },
          { key: 'n', label: 'Outer power (n)', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const m = reqNum(v, 'm');
          const n = reqNum(v, 'n');
          const exp = m * n;
          if (Math.abs(a) < EPS && exp < 0) {
            return { ok: false, error: 'Cannot raise 0 to a negative power.' };
          }
          const val = a ** exp;
          if (!Number.isFinite(val)) {
            return { ok: false, error: 'That result is too large to display cleanly.' };
          }
          return {
            ok: true,
            answer: `${formatDecimal(a)}^${formatDecimal(exp)} = ${formatExactOrDecimal(val)}`,
            steps: [
              'Rule: (aᵐ)ⁿ = a^(m × n)',
              `Multiply powers: ${formatDecimal(m)} × ${formatDecimal(n)} = ${formatDecimal(exp)}`,
              `Result: ${formatDecimal(a)}^${formatDecimal(exp)} = ${formatExactOrDecimal(val)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'logarithm',
    name: 'Logarithm',
    category: 'algebra',
    summary: 'Connect log_b(x) = y with b^y = x.',
    latex: '\\log_b(x) = y \\iff b^y = x',
    keywords: ['log', 'logarithm', 'base', 'exponent'],
    example: { targetId: 'y', values: { b: '2', x: '8' } },
    targets: [
      {
        id: 'y',
        label: 'y (log value)',
        latex: 'y = \\frac{\\ln(x)}{\\ln(b)}',
        fields: [
          { key: 'b', label: 'Base (b)', placeholder: 'e.g. 10 or 2' },
          { key: 'x', label: 'Number (x)', placeholder: 'e.g. 100 or 8' },
        ],
        solve: (v) => {
          const b = reqNum(v, 'b');
          const x = reqNum(v, 'x');
          if (b <= 0 || Math.abs(b - 1) < EPS) {
            return { ok: false, error: 'Base b must be greater than 0 and not equal to 1.' };
          }
          if (x <= 0) {
            return { ok: false, error: 'Number x must be greater than 0.' };
          }
          const y = Math.log(x) / Math.log(b);
          return {
            ok: true,
            answer: `y = ${formatExactOrDecimal(y)}`,
            steps: [
              `Formula: log_${formatDecimal(b)}(${formatDecimal(x)}) = ln(${formatDecimal(x)}) / ln(${formatDecimal(b)})`,
              `Check: ${formatDecimal(b)}^${formatDecimal(y)} = ${formatDecimal(x)}`,
              `Result: y = ${formatExactOrDecimal(y)}`,
            ],
          };
        },
      },
      {
        id: 'x',
        label: 'x (number)',
        latex: 'x = b^y',
        fields: [
          { key: 'b', label: 'Base (b)', placeholder: 'e.g. 2' },
          { key: 'y', label: 'Log value (y)', placeholder: 'e.g. 3' },
        ],
        solve: (v) => {
          const b = reqNum(v, 'b');
          const y = reqNum(v, 'y');
          if (b <= 0 || Math.abs(b - 1) < EPS) {
            return { ok: false, error: 'Base b must be greater than 0 and not equal to 1.' };
          }
          const x = b ** y;
          if (!Number.isFinite(x)) {
            return { ok: false, error: 'That result is too large to display cleanly.' };
          }
          return {
            ok: true,
            answer: `x = ${formatExactOrDecimal(x)}`,
            steps: [
              'Formula: x = b^y',
              `Put values in: x = ${formatDecimal(b)}^${formatDecimal(y)}`,
              `Result: x = ${formatExactOrDecimal(x)}`,
            ],
          };
        },
      },
      {
        id: 'b',
        label: 'b (base)',
        latex: 'b = x^{1/y}',
        fields: [
          { key: 'x', label: 'Number (x)', placeholder: 'e.g. 8' },
          { key: 'y', label: 'Log value (y)', placeholder: 'e.g. 3' },
        ],
        solve: (v) => {
          const x = reqNum(v, 'x');
          const y = reqNum(v, 'y');
          if (x <= 0) {
            return { ok: false, error: 'Number x must be greater than 0.' };
          }
          if (Math.abs(y) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: y must not be 0.' };
          }
          const b = x ** (1 / y);
          if (b <= 0 || Math.abs(b - 1) < EPS) {
            return { ok: false, error: 'No valid logarithm base exists for those values.' };
          }
          return {
            ok: true,
            answer: `b = ${formatExactOrDecimal(b)}`,
            steps: [
              'Formula: b = x^(1/y)',
              `Put values in: b = ${formatDecimal(x)}^(1/${formatDecimal(y)})`,
              `Result: b = ${formatExactOrDecimal(b)}`,
            ],
          };
        },
      },
    ],
  },
];

export { formatSignedTerm };
