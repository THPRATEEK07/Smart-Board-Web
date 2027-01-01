import {
  EPS,
  factorial,
  formatDecimal,
  formatExactOrDecimal,
  formatSqrtResult,
} from '../exactFormat';
import { reqNum, type FormulaDef } from '../formulaTypes';

export const SEQUENCE_COORD_FORMULAS: readonly FormulaDef[] = [
  {
    id: 'arithmetic-nth',
    name: 'Arithmetic sequence (nth term)',
    category: 'sequences',
    summary: 'Find the nth term, first term, common difference, or n.',
    latex: 'a_n = a + (n - 1)d',
    keywords: ['arithmetic', 'sequence', 'ap', 'nth term', 'difference'],
    example: { targetId: 'an', values: { a: '3', d: '4', n: '10' } },
    targets: [
      {
        id: 'an',
        label: 'nth term (aₙ)',
        latex: 'a_n = a + (n - 1)d',
        fields: [
          { key: 'a', label: 'First term (a)', placeholder: 'e.g. 3' },
          { key: 'd', label: 'Common difference (d)', placeholder: 'e.g. 4' },
          { key: 'n', label: 'Term number (n)', kind: 'integer', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const d = reqNum(v, 'd');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 1) {
            return { ok: false, error: 'Term number n must be a whole number (1 or greater).' };
          }
          const an = a + (n - 1) * d;
          return {
            ok: true,
            answer: `a_${n} = ${formatExactOrDecimal(an)}`,
            steps: [
              'Formula: aₙ = a + (n − 1)d',
              `Put values in: ${formatDecimal(a)} + (${n} − 1) × ${formatDecimal(d)} = ${formatDecimal(a)} + ${formatDecimal((n - 1) * d)}`,
              `Result: ${formatExactOrDecimal(an)}`,
            ],
          };
        },
      },
      {
        id: 'a',
        label: 'First term (a)',
        latex: 'a = a_n - (n - 1)d',
        fields: [
          { key: 'an', label: 'nth term (aₙ)', placeholder: 'e.g. 39' },
          { key: 'd', label: 'Common difference (d)', placeholder: 'e.g. 4' },
          { key: 'n', label: 'Term number (n)', kind: 'integer', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const an = reqNum(v, 'an');
          const d = reqNum(v, 'd');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 1) {
            return { ok: false, error: 'Term number n must be a whole number (1 or greater).' };
          }
          const a = an - (n - 1) * d;
          return {
            ok: true,
            answer: `a = ${formatExactOrDecimal(a)}`,
            steps: [
              'Formula: a = aₙ − (n − 1)d',
              `Put values in: ${formatDecimal(an)} − (${n} − 1) × ${formatDecimal(d)}`,
              `Result: a = ${formatExactOrDecimal(a)}`,
            ],
          };
        },
      },
      {
        id: 'd',
        label: 'Common difference (d)',
        latex: 'd = \\frac{a_n - a}{n - 1}',
        fields: [
          { key: 'a', label: 'First term (a)', placeholder: 'e.g. 3' },
          { key: 'an', label: 'nth term (aₙ)', placeholder: 'e.g. 39' },
          { key: 'n', label: 'Term number (n)', kind: 'integer', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const an = reqNum(v, 'an');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 2) {
            return { ok: false, error: 'Term number n must be a whole number (2 or greater).' };
          }
          const d = (an - a) / (n - 1);
          return {
            ok: true,
            answer: `d = ${formatExactOrDecimal(d)}`,
            steps: [
              'Formula: d = (aₙ − a) / (n − 1)',
              `Put values in: (${formatDecimal(an)} − ${formatDecimal(a)}) / (${n} − 1)`,
              `Result: d = ${formatExactOrDecimal(d)}`,
            ],
          };
        },
      },
      {
        id: 'n',
        label: 'Term number (n)',
        latex: 'n = \\frac{a_n - a}{d} + 1',
        fields: [
          { key: 'a', label: 'First term (a)', placeholder: 'e.g. 3' },
          { key: 'an', label: 'nth term (aₙ)', placeholder: 'e.g. 39' },
          { key: 'd', label: 'Common difference (d)', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const an = reqNum(v, 'an');
          const d = reqNum(v, 'd');
          if (Math.abs(d) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: common difference d cannot be 0.' };
          }
          const n = (an - a) / d + 1;
          if (n < 1 - EPS) {
            return { ok: false, error: 'That term does not exist in this sequence (n < 1).' };
          }
          return {
            ok: true,
            answer: `n = ${formatDecimal(n, 4)}`,
            secondary:
              Math.abs(n - Math.round(n)) > 1e-6
                ? 'n is not a whole number, so this value is not an exact term in the sequence.'
                : undefined,
            steps: [
              'Formula: n = (aₙ − a) / d + 1',
              `Put values in: (${formatDecimal(an)} − ${formatDecimal(a)}) / ${formatDecimal(d)} + 1`,
              `Result: n = ${formatDecimal(n, 4)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'arithmetic-sum',
    name: 'Arithmetic series (sum)',
    category: 'sequences',
    summary: 'Sum the first n terms of an arithmetic sequence.',
    latex: 'S_n = \\frac{n}{2}(2a + (n - 1)d)',
    keywords: ['arithmetic', 'sum', 'series', 'ap', 'sn'],
    example: { targetId: 'sn', values: { a: '2', d: '3', n: '10' } },
    targets: [
      {
        id: 'sn',
        label: 'Sum (Sₙ)',
        latex: 'S_n = \\frac{n}{2}(2a + (n - 1)d)',
        fields: [
          { key: 'a', label: 'First term (a)', placeholder: 'e.g. 2' },
          { key: 'd', label: 'Common difference (d)', placeholder: 'e.g. 3' },
          { key: 'n', label: 'Number of terms (n)', kind: 'integer', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const d = reqNum(v, 'd');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 1) {
            return { ok: false, error: 'Number of terms n must be a whole number (1 or greater).' };
          }
          const inner = 2 * a + (n - 1) * d;
          const sn = (n / 2) * inner;
          return {
            ok: true,
            answer: `S_${n} = ${formatExactOrDecimal(sn)}`,
            steps: [
              'Formula: Sₙ = (n / 2)(2a + (n − 1)d)',
              `Put values in: (${n} / 2)(2×${formatDecimal(a)} + ${n - 1}×${formatDecimal(d)}) = ${formatDecimal(n / 2)} × ${formatDecimal(inner)}`,
              `Result: ${formatExactOrDecimal(sn)}`,
            ],
          };
        },
      },
      {
        id: 'a',
        label: 'First term (a)',
        latex: 'a = \\frac{2S_n/n - (n - 1)d}{2}',
        fields: [
          { key: 'sn', label: 'Sum (Sₙ)', placeholder: 'e.g. 155' },
          { key: 'd', label: 'Common difference (d)', placeholder: 'e.g. 3' },
          { key: 'n', label: 'Number of terms (n)', kind: 'integer', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const sn = reqNum(v, 'sn');
          const d = reqNum(v, 'd');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 1) {
            return { ok: false, error: 'Number of terms n must be a whole number (1 or greater).' };
          }
          const a = ((2 * sn) / n - (n - 1) * d) / 2;
          return {
            ok: true,
            answer: `a = ${formatExactOrDecimal(a)}`,
            steps: [
              'Formula: a = (2Sₙ/n − (n − 1)d) / 2',
              `Put values in: (${formatDecimal((2 * sn) / n)} − ${formatDecimal((n - 1) * d)}) / 2`,
              `Result: a = ${formatExactOrDecimal(a)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'geometric-nth',
    name: 'Geometric sequence (nth term)',
    category: 'sequences',
    summary: 'Find the nth term, first term, or common ratio.',
    latex: 'a_n = ar^{n-1}',
    keywords: ['geometric', 'sequence', 'gp', 'ratio', 'nth term'],
    example: { targetId: 'an', values: { a: '2', r: '3', n: '5' } },
    targets: [
      {
        id: 'an',
        label: 'nth term (aₙ)',
        latex: 'a_n = ar^{n-1}',
        fields: [
          { key: 'a', label: 'First term (a)', placeholder: 'e.g. 2' },
          { key: 'r', label: 'Common ratio (r)', placeholder: 'e.g. 3' },
          { key: 'n', label: 'Term number (n)', kind: 'integer', placeholder: 'e.g. 5' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const r = reqNum(v, 'r');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 1) {
            return { ok: false, error: 'Term number n must be a whole number (1 or greater).' };
          }
          const an = a * r ** (n - 1);
          if (!Number.isFinite(an)) {
            return { ok: false, error: 'Result is too large to display cleanly.' };
          }
          return {
            ok: true,
            answer: `a_${n} = ${formatExactOrDecimal(an)}`,
            steps: [
              'Formula: aₙ = a × r^(n − 1)',
              `Put values in: ${formatDecimal(a)} × ${formatDecimal(r)}^${n - 1}`,
              `Result: ${formatExactOrDecimal(an)}`,
            ],
          };
        },
      },
      {
        id: 'a',
        label: 'First term (a)',
        latex: 'a = \\frac{a_n}{r^{n-1}}',
        fields: [
          { key: 'an', label: 'nth term (aₙ)', placeholder: 'e.g. 162' },
          { key: 'r', label: 'Common ratio (r)', placeholder: 'e.g. 3' },
          { key: 'n', label: 'Term number (n)', kind: 'integer', placeholder: 'e.g. 5' },
        ],
        solve: (v) => {
          const an = reqNum(v, 'an');
          const r = reqNum(v, 'r');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 1) {
            return { ok: false, error: 'Term number n must be a whole number (1 or greater).' };
          }
          const denom = r ** (n - 1);
          if (Math.abs(denom) < EPS) {
            return { ok: false, error: 'Cannot divide by zero: r must not be 0 when n > 1.' };
          }
          const a = an / denom;
          return {
            ok: true,
            answer: `a = ${formatExactOrDecimal(a)}`,
            steps: [
              'Formula: a = aₙ / r^(n − 1)',
              `Put values in: ${formatDecimal(an)} / ${formatDecimal(denom)}`,
              `Result: a = ${formatExactOrDecimal(a)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'geometric-sum',
    name: 'Geometric series (sum)',
    category: 'sequences',
    summary: 'Sum the first n terms of a geometric sequence.',
    latex: 'S_n = a\\frac{1 - r^n}{1 - r}',
    keywords: ['geometric', 'sum', 'series', 'gp', 'sn'],
    example: { targetId: 'sn', values: { a: '2', r: '3', n: '4' } },
    targets: [
      {
        id: 'sn',
        label: 'Sum (Sₙ)',
        latex: 'S_n = a\\frac{1 - r^n}{1 - r}',
        fields: [
          { key: 'a', label: 'First term (a)', placeholder: 'e.g. 2' },
          { key: 'r', label: 'Common ratio (r)', placeholder: 'e.g. 3' },
          { key: 'n', label: 'Number of terms (n)', kind: 'integer', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const r = reqNum(v, 'r');
          const n = reqNum(v, 'n');
          if (!Number.isInteger(n) || n < 1) {
            return { ok: false, error: 'Number of terms n must be a whole number (1 or greater).' };
          }
          if (Math.abs(r - 1) < EPS) {
            const sn = a * n;
            return {
              ok: true,
              answer: `S_${n} = ${formatExactOrDecimal(sn)}`,
              steps: [
                'Because r = 1, every term equals a.',
                `Sₙ = a × n = ${formatDecimal(a)} × ${n} = ${formatExactOrDecimal(sn)}`,
              ],
            };
          }
          const sn = (a * (1 - r ** n)) / (1 - r);
          if (!Number.isFinite(sn)) {
            return { ok: false, error: 'Result is too large to display cleanly.' };
          }
          return {
            ok: true,
            answer: `S_${n} = ${formatExactOrDecimal(sn)}`,
            steps: [
              'Formula: Sₙ = a(1 − rⁿ) / (1 − r)',
              `Put values in: ${formatDecimal(a)} × (1 − ${formatDecimal(r)}^${n}) / (1 − ${formatDecimal(r)})`,
              `Result: ${formatExactOrDecimal(sn)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'npr-ncr',
    name: 'Permutations & Combinations (nPr / nCr)',
    category: 'sequences',
    summary: 'Count ordered arrangements (nPr) or selections (nCr).',
    latex: '^{n}P_{r} = \\frac{n!}{(n-r)!},\\quad ^{n}C_{r} = \\frac{n!}{r!(n-r)!}',
    keywords: ['npr', 'ncr', 'permutation', 'combination', 'factorial', 'choose'],
    example: { targetId: 'ncr', values: { n: '6', r: '2' } },
    targets: [
      {
        id: 'npr',
        label: 'nPr (order matters)',
        latex: '^{n}P_{r} = \\frac{n!}{(n - r)!}',
        fields: [
          { key: 'n', label: 'Total items (n)', kind: 'integer', placeholder: 'e.g. 6' },
          { key: 'r', label: 'Items chosen (r)', kind: 'integer', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const n = reqNum(v, 'n');
          const r = reqNum(v, 'r');
          if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0) {
            return { ok: false, error: 'n and r must be whole numbers (0 or greater).' };
          }
          if (r > n) {
            return { ok: false, error: 'r cannot be greater than n.' };
          }
          if (n > 20) {
            return { ok: false, error: 'Enter n of 20 or less for exact whole-number counting.' };
          }
          const ans = Math.round(factorial(n) / factorial(n - r));
          return {
            ok: true,
            answer: `${n}P${r} = ${ans}`,
            steps: [
              'Formula: nPr = n! / (n − r)!',
              `Put values in: ${n}! / ${n - r}!`,
              `Result: ${ans}`,
            ],
          };
        },
      },
      {
        id: 'ncr',
        label: 'nCr (order ignored)',
        latex: '^{n}C_{r} = \\frac{n!}{r!(n - r)!}',
        fields: [
          { key: 'n', label: 'Total items (n)', kind: 'integer', placeholder: 'e.g. 6' },
          { key: 'r', label: 'Items chosen (r)', kind: 'integer', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const n = reqNum(v, 'n');
          const r = reqNum(v, 'r');
          if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0) {
            return { ok: false, error: 'n and r must be whole numbers (0 or greater).' };
          }
          if (r > n) {
            return { ok: false, error: 'r cannot be greater than n.' };
          }
          if (n > 20) {
            return { ok: false, error: 'Enter n of 20 or less for exact whole-number counting.' };
          }
          const ans = Math.round(factorial(n) / (factorial(r) * factorial(n - r)));
          return {
            ok: true,
            answer: `${n}C${r} = ${ans}`,
            steps: [
              'Formula: nCr = n! / (r! × (n − r)!)',
              `Put values in: ${n}! / (${r}! × ${n - r}!)`,
              `Result: ${ans}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'coord-distance',
    name: 'Distance between two points',
    category: 'coordinate',
    summary: 'Exact root and decimal distance from (x₁, y₁) to (x₂, y₂).',
    latex: 'd = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}',
    keywords: ['distance', 'coordinate', 'points', 'length'],
    example: { targetId: 'd', values: { x1: '1', y1: '2', x2: '4', y2: '6' } },
    targets: [
      {
        id: 'd',
        label: 'Distance (d)',
        latex: 'd = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}',
        fields: [
          { key: 'x1', label: 'x₁', placeholder: 'e.g. 1' },
          { key: 'y1', label: 'y₁', placeholder: 'e.g. 2' },
          { key: 'x2', label: 'x₂', placeholder: 'e.g. 4' },
          { key: 'y2', label: 'y₂', placeholder: 'e.g. 6' },
        ],
        solve: (v) => {
          const dx = reqNum(v, 'x2') - reqNum(v, 'x1');
          const dy = reqNum(v, 'y2') - reqNum(v, 'y1');
          const rad = dx * dx + dy * dy;
          const answer = formatSqrtResult(rad);
          return {
            ok: true,
            answer: `d = ${answer}`,
            steps: [
              'Formula: d = √((x₂ − x₁)² + (y₂ − y₁)²)',
              `Put values in: √((${formatDecimal(dx)})² + (${formatDecimal(dy)})²) = √${formatDecimal(rad)}`,
              `Result: d = ${answer}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'coord-midpoint',
    name: 'Midpoint of two points',
    category: 'coordinate',
    summary: 'Find the point halfway between (x₁, y₁) and (x₂, y₂).',
    latex: 'M = \\left(\\frac{x_1 + x_2}{2},\\; \\frac{y_1 + y_2}{2}\\right)',
    keywords: ['midpoint', 'middle', 'coordinate', 'points'],
    example: { targetId: 'm', values: { x1: '2', y1: '3', x2: '6', y2: '9' } },
    targets: [
      {
        id: 'm',
        label: 'Midpoint (M)',
        latex: 'M = \\left(\\frac{x_1 + x_2}{2},\\; \\frac{y_1 + y_2}{2}\\right)',
        fields: [
          { key: 'x1', label: 'x₁', placeholder: 'e.g. 2' },
          { key: 'y1', label: 'y₁', placeholder: 'e.g. 3' },
          { key: 'x2', label: 'x₂', placeholder: 'e.g. 6' },
          { key: 'y2', label: 'y₂', placeholder: 'e.g. 9' },
        ],
        solve: (v) => {
          const x1 = reqNum(v, 'x1');
          const y1 = reqNum(v, 'y1');
          const x2 = reqNum(v, 'x2');
          const y2 = reqNum(v, 'y2');
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          return {
            ok: true,
            answer: `M = (${formatDecimal(mx)}, ${formatDecimal(my)})`,
            steps: [
              'Formula: M = ((x₁ + x₂)/2, (y₁ + y₂)/2)',
              `Put values in: ((${formatDecimal(x1)} + ${formatDecimal(x2)})/2, (${formatDecimal(y1)} + ${formatDecimal(y2)})/2)`,
              `Result: (${formatExactOrDecimal(mx)}, ${formatExactOrDecimal(my)})`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'coord-slope',
    name: 'Slope (gradient) of a line',
    category: 'coordinate',
    summary: 'Find the steepness between two points.',
    latex: 'm = \\frac{y_2 - y_1}{x_2 - x_1}',
    keywords: ['slope', 'gradient', 'steepness', 'rise', 'run'],
    example: { targetId: 'm', values: { x1: '1', y1: '2', x2: '5', y2: '10' } },
    targets: [
      {
        id: 'm',
        label: 'Slope (m)',
        latex: 'm = \\frac{y_2 - y_1}{x_2 - x_1}',
        fields: [
          { key: 'x1', label: 'x₁', placeholder: 'e.g. 1' },
          { key: 'y1', label: 'y₁', placeholder: 'e.g. 2' },
          { key: 'x2', label: 'x₂', placeholder: 'e.g. 5' },
          { key: 'y2', label: 'y₂', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const dx = reqNum(v, 'x2') - reqNum(v, 'x1');
          const dy = reqNum(v, 'y2') - reqNum(v, 'y1');
          if (Math.abs(dx) < EPS) {
            return {
              ok: false,
              error: 'Cannot divide by zero: this is a vertical line, so the slope is undefined.',
            };
          }
          const m = dy / dx;
          return {
            ok: true,
            answer: `m = ${formatExactOrDecimal(m)}`,
            steps: [
              'Formula: m = (y₂ − y₁) / (x₂ − x₁)',
              `Put values in: m = ${formatDecimal(dy)} / ${formatDecimal(dx)}`,
              `Result: m = ${formatExactOrDecimal(m)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'line-equation',
    name: 'Equation of a line',
    category: 'coordinate',
    summary: 'Find y = mx + c from two points or a slope and a point.',
    latex: 'y = mx + c',
    keywords: ['equation of line', 'y=mx+c', 'intercept', 'coordinate'],
    example: { targetId: 'two-points', values: { x1: '0', y1: '2', x2: '2', y2: '8' } },
    targets: [
      {
        id: 'two-points',
        label: 'From two points',
        latex: 'y - y_1 = m(x - x_1)',
        fields: [
          { key: 'x1', label: 'x₁', placeholder: 'e.g. 0' },
          { key: 'y1', label: 'y₁', placeholder: 'e.g. 2' },
          { key: 'x2', label: 'x₂', placeholder: 'e.g. 2' },
          { key: 'y2', label: 'y₂', placeholder: 'e.g. 8' },
        ],
        solve: (v) => {
          const x1 = reqNum(v, 'x1');
          const y1 = reqNum(v, 'y1');
          const x2 = reqNum(v, 'x2');
          const y2 = reqNum(v, 'y2');
          const dx = x2 - x1;
          const dy = y2 - y1;
          if (Math.abs(dx) < EPS && Math.abs(dy) < EPS) {
            return { ok: false, error: 'Enter two different points to define a line.' };
          }
          if (Math.abs(dx) < EPS) {
            return {
              ok: true,
              answer: `x = ${formatDecimal(x1)}`,
              secondary: 'Vertical line (slope is undefined).',
              steps: [
                `Both points have x = ${formatDecimal(x1)}.`,
                `Result: vertical line x = ${formatDecimal(x1)}`,
              ],
            };
          }
          const m = dy / dx;
          const c = y1 - m * x1;
          const cPart =
            Math.abs(c) < EPS
              ? ''
              : c < 0
                ? ` − ${formatDecimal(Math.abs(c))}`
                : ` + ${formatDecimal(c)}`;
          const eq = Math.abs(m) < EPS ? `y = ${formatDecimal(c)}` : `y = ${formatDecimal(m)}x${cPart}`;
          return {
            ok: true,
            answer: eq,
            steps: [
              `Slope: m = (${formatDecimal(y2)} − ${formatDecimal(y1)}) / (${formatDecimal(x2)} − ${formatDecimal(x1)}) = ${formatDecimal(m)}`,
              `Intercept: c = y₁ − m·x₁ = ${formatDecimal(y1)} − (${formatDecimal(m)})(${formatDecimal(x1)}) = ${formatDecimal(c)}`,
              `Result: ${eq}`,
            ],
          };
        },
      },
      {
        id: 'slope-point',
        label: 'From slope & point',
        latex: 'y = mx + (y_1 - mx_1)',
        fields: [
          { key: 'm', label: 'Slope (m)', placeholder: 'e.g. 3' },
          { key: 'x1', label: 'Point x₁', placeholder: 'e.g. 2' },
          { key: 'y1', label: 'Point y₁', placeholder: 'e.g. 8' },
        ],
        solve: (v) => {
          const m = reqNum(v, 'm');
          const x1 = reqNum(v, 'x1');
          const y1 = reqNum(v, 'y1');
          const c = y1 - m * x1;
          const cPart =
            Math.abs(c) < EPS
              ? ''
              : c < 0
                ? ` − ${formatDecimal(Math.abs(c))}`
                : ` + ${formatDecimal(c)}`;
          const eq = Math.abs(m) < EPS ? `y = ${formatDecimal(c)}` : `y = ${formatDecimal(m)}x${cPart}`;
          return {
            ok: true,
            answer: eq,
            steps: [
              `Formula: c = y₁ − m·x₁`,
              `Put values in: c = ${formatDecimal(y1)} − (${formatDecimal(m)})(${formatDecimal(x1)}) = ${formatDecimal(c)}`,
              `Result: ${eq}`,
            ],
          };
        },
      },
    ],
  },
];
