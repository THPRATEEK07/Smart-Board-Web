import {
  EPS,
  formatDecimal,
  formatExactOrDecimal,
  gcdInt,
  lcmInt,
  parseNumberList,
  simplifyFraction,
} from '../exactFormat';
import { reqNum, type FormulaDef, type FormulaResult } from '../formulaTypes';

function getList(raw: Record<string, string>, key: string) {
  return parseNumberList(raw[key] ?? '');
}

export const STATS_NUMBERS_MONEY_FORMULAS: readonly FormulaDef[] = [
  {
    id: 'statistics-basic',
    name: 'Mean, median, mode & range',
    category: 'statistics',
    summary: 'Enter a list of numbers separated by commas or spaces.',
    latex: '\\bar{x} = \\frac{\\sum x}{n}',
    keywords: ['mean', 'average', 'median', 'mode', 'range', 'statistics'],
    example: { targetId: 'mean', values: { list: '4, 8, 6, 5, 3, 4' } },
    targets: [
      {
        id: 'mean',
        label: 'Mean (average)',
        latex: '\\bar{x} = \\frac{\\sum x}{n}',
        fields: [{ key: 'list', label: 'Numbers', kind: 'list', placeholder: 'e.g. 4, 8, 6, 5, 3' }],
        solve: (_v, raw) => {
          const parsed = getList(raw, 'list');
          if (!parsed.ok) return parsed;
          const nums = parsed.values;
          const sum = nums.reduce((acc, x) => acc + x, 0);
          const mean = sum / nums.length;
          return {
            ok: true,
            answer: `Mean = ${formatExactOrDecimal(mean)}`,
            steps: [
              `Add all ${nums.length} numbers: sum = ${formatDecimal(sum)}`,
              `Divide by ${nums.length}: ${formatDecimal(sum)} / ${nums.length}`,
              `Result: ${formatExactOrDecimal(mean)}`,
            ],
          };
        },
      },
      {
        id: 'median',
        label: 'Median (middle value)',
        latex: '\\text{Median} = \\text{middle value}',
        fields: [{ key: 'list', label: 'Numbers', kind: 'list', placeholder: 'e.g. 4, 8, 6, 5, 3' }],
        solve: (_v, raw) => {
          const parsed = getList(raw, 'list');
          if (!parsed.ok) return parsed;
          const sorted = [...parsed.values].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          const median =
            sorted.length % 2 === 1
              ? (sorted[mid] ?? 0)
              : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
          return {
            ok: true,
            answer: `Median = ${formatExactOrDecimal(median)}`,
            steps: [
              `Sort in order: ${sorted.map((x) => formatDecimal(x)).join(', ')}`,
              sorted.length % 2 === 1
                ? `Middle value (position ${mid + 1}): ${formatDecimal(median)}`
                : `Average of the two middle values (${formatDecimal(sorted[mid - 1] ?? 0)} and ${formatDecimal(sorted[mid] ?? 0)})`,
              `Result: ${formatExactOrDecimal(median)}`,
            ],
          };
        },
      },
      {
        id: 'mode',
        label: 'Mode (most common)',
        latex: '\\text{Mode} = \\text{most frequent}',
        fields: [{ key: 'list', label: 'Numbers', kind: 'list', placeholder: 'e.g. 4, 8, 6, 4, 3' }],
        solve: (_v, raw) => {
          const parsed = getList(raw, 'list');
          if (!parsed.ok) return parsed;
          const counts = new Map<number, number>();
          let maxCount = 0;
          for (const n of parsed.values) {
            const c = (counts.get(n) ?? 0) + 1;
            counts.set(n, c);
            if (c > maxCount) maxCount = c;
          }
          if (maxCount <= 1) {
            return {
              ok: true,
              answer: 'No mode',
              secondary: 'Every number appears only once.',
              steps: [`Checked ${parsed.values.length} numbers — none repeat.`],
            };
          }
          const modes = [...counts.entries()]
            .filter(([, c]) => c === maxCount)
            .map(([n]) => formatDecimal(n));
          return {
            ok: true,
            answer: `Mode = ${modes.join(', ')}`,
            secondary: `Appears ${maxCount} times.`,
            steps: [
              `Highest frequency is ${maxCount}.`,
              `Most common value(s): ${modes.join(', ')}`,
            ],
          };
        },
      },
      {
        id: 'range',
        label: 'Range (max − min)',
        latex: '\\text{Range} = \\max - \\min',
        fields: [{ key: 'list', label: 'Numbers', kind: 'list', placeholder: 'e.g. 4, 8, 6, 5, 3' }],
        solve: (_v, raw) => {
          const parsed = getList(raw, 'list');
          if (!parsed.ok) return parsed;
          const min = Math.min(...parsed.values);
          const max = Math.max(...parsed.values);
          const range = max - min;
          return {
            ok: true,
            answer: `Range = ${formatExactOrDecimal(range)}`,
            steps: [
              `Largest: ${formatDecimal(max)}, Smallest: ${formatDecimal(min)}`,
              `Range = ${formatDecimal(max)} − ${formatDecimal(min)} = ${formatExactOrDecimal(range)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'std-dev',
    name: 'Standard deviation',
    category: 'statistics',
    summary: 'Measure how spread out a list of numbers is.',
    latex: 's = \\sqrt{\\frac{\\sum (x - \\bar{x})^2}{n - 1}}',
    keywords: ['standard deviation', 'variance', 'spread', 'statistics'],
    example: { targetId: 'population', values: { list: '2, 4, 4, 4, 5, 5, 7, 9' } },
    targets: [
      {
        id: 'population',
        label: 'Population SD (σ)',
        latex: '\\sigma = \\sqrt{\\frac{\\sum (x - \\bar{x})^2}{n}}',
        fields: [{ key: 'list', label: 'Numbers', kind: 'list', placeholder: 'e.g. 2, 4, 4, 4, 5, 5, 7, 9' }],
        solve: (_v, raw) => {
          const parsed = getList(raw, 'list');
          if (!parsed.ok) return parsed;
          const nums = parsed.values;
          const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          const sqSum = nums.reduce((a, x) => a + (x - mean) ** 2, 0);
          const variance = sqSum / nums.length;
          const sd = Math.sqrt(variance);
          return {
            ok: true,
            answer: `σ = ${formatDecimal(sd, 4)}`,
            secondary: `Variance σ² = ${formatDecimal(variance, 4)}, Mean = ${formatDecimal(mean, 4)}`,
            steps: [
              `Mean: x̄ = ${formatDecimal(mean, 4)}`,
              `Sum of squared gaps: Σ(x − x̄)² = ${formatDecimal(sqSum, 4)}`,
              `Variance: σ² = ${formatDecimal(sqSum, 4)} / ${nums.length} = ${formatDecimal(variance, 4)}`,
              `Result: σ = √${formatDecimal(variance, 4)} = ${formatDecimal(sd, 4)}`,
            ],
          };
        },
      },
      {
        id: 'sample',
        label: 'Sample SD (s)',
        latex: 's = \\sqrt{\\frac{\\sum (x - \\bar{x})^2}{n - 1}}',
        fields: [{ key: 'list', label: 'Numbers', kind: 'list', placeholder: 'e.g. 2, 4, 4, 4, 5, 5, 7, 9' }],
        solve: (_v, raw) => {
          const parsed = getList(raw, 'list');
          if (!parsed.ok) return parsed;
          const nums = parsed.values;
          if (nums.length < 2) {
            return { ok: false, error: 'Enter at least 2 numbers for sample standard deviation.' };
          }
          const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          const sqSum = nums.reduce((a, x) => a + (x - mean) ** 2, 0);
          const variance = sqSum / (nums.length - 1);
          const sd = Math.sqrt(variance);
          return {
            ok: true,
            answer: `s = ${formatDecimal(sd, 4)}`,
            secondary: `Variance s² = ${formatDecimal(variance, 4)}, Mean = ${formatDecimal(mean, 4)}`,
            steps: [
              `Mean: x̄ = ${formatDecimal(mean, 4)}`,
              `Sum of squared gaps: Σ(x − x̄)² = ${formatDecimal(sqSum, 4)}`,
              `Variance: s² = ${formatDecimal(sqSum, 4)} / (${nums.length} − 1) = ${formatDecimal(variance, 4)}`,
              `Result: s = √${formatDecimal(variance, 4)} = ${formatDecimal(sd, 4)}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'probability',
    name: 'Probability',
    category: 'statistics',
    summary: 'Exact fraction, decimal, and percentage chance of an event.',
    latex: 'P(E) = \\frac{\\text{Favourable}}{\\text{Total}}',
    keywords: ['probability', 'chance', 'event', 'fraction', 'percent'],
    example: { targetId: 'p', values: { fav: '3', total: '8' } },
    targets: [
      {
        id: 'p',
        label: 'Probability P(E)',
        latex: 'P(E) = \\frac{\\text{Favourable}}{\\text{Total}}',
        fields: [
          { key: 'fav', label: 'Favourable outcomes', placeholder: 'e.g. 3' },
          { key: 'total', label: 'Total outcomes', placeholder: 'e.g. 8' },
        ],
        solve: (v) => {
          const fav = reqNum(v, 'fav');
          const total = reqNum(v, 'total');
          if (total <= 0) return { ok: false, error: 'Total outcomes must be greater than 0.' };
          if (fav < 0 || fav > total) {
            return { ok: false, error: 'Favourable outcomes must be between 0 and total outcomes.' };
          }
          const p = fav / total;
          const simp = simplifyFraction(fav, total);
          return {
            ok: true,
            answer:
              Number.isInteger(fav) && Number.isInteger(total)
                ? `${simp.num}/${simp.den} (${formatDecimal(p, 4)} or ${formatDecimal(p * 100, 2)}%)`
                : `${formatDecimal(p, 4)} (${formatDecimal(p * 100, 2)}%)`,
            steps: [
              'Formula: P(E) = Favourable / Total',
              `Put values in: ${formatDecimal(fav)} / ${formatDecimal(total)}`,
              `Result: ${formatDecimal(p, 4)} = ${formatDecimal(p * 100, 2)}%`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'hcf-lcm',
    name: 'HCF & LCM',
    category: 'numbers',
    summary: 'Highest common factor (GCD) and least common multiple.',
    latex: '\\text{HCF} \\times \\text{LCM} = a \\times b',
    keywords: ['hcf', 'gcd', 'lcm', 'factor', 'multiple', 'numbers'],
    example: { targetId: 'both', values: { list: '12, 18' } },
    targets: [
      {
        id: 'both',
        label: 'HCF & LCM',
        latex: '\\text{HCF} \\times \\text{LCM} = |a \\times b|',
        fields: [{ key: 'list', label: 'Whole numbers', kind: 'list', placeholder: 'e.g. 12, 18 (or 12, 18, 24)' }],
        solve: (_v, raw) => {
          const parsed = getList(raw, 'list');
          if (!parsed.ok) return parsed;
          const nums = parsed.values;
          if (nums.length < 2) {
            return { ok: false, error: 'Enter at least 2 whole numbers.' };
          }
          if (nums.some((n) => !Number.isInteger(n) || n <= 0)) {
            return { ok: false, error: 'HCF and LCM need positive whole numbers (1 or greater).' };
          }
          const hcf = nums.reduce((acc, n) => gcdInt(acc, n));
          const lcm = nums.reduce((acc, n) => lcmInt(acc, n));
          return {
            ok: true,
            answer: `HCF = ${hcf}, LCM = ${lcm}`,
            steps: [
              `Numbers: ${nums.join(', ')}`,
              `Highest common factor (HCF): ${hcf}`,
              `Least common multiple (LCM): ${lcm}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'fractions',
    name: 'Fractions (+ − × ÷)',
    category: 'numbers',
    summary: 'Add, subtract, multiply, or divide two fractions exactly.',
    latex: '\\frac{a}{b} \\;\\circ\\; \\frac{c}{d}',
    keywords: ['fraction', 'add', 'subtract', 'multiply', 'divide', 'simplify'],
    example: { targetId: 'add', values: { a: '1', b: '2', c: '1', d: '3' } },
    targets: [
      ...(['add', 'subtract', 'multiply', 'divide'] as const).map((op) => ({
        id: op,
        label:
          op === 'add'
            ? 'Add (+)'
            : op === 'subtract'
              ? 'Subtract (−)'
              : op === 'multiply'
                ? 'Multiply (×)'
                : 'Divide (÷)',
        latex:
          op === 'add'
            ? '\\frac{a}{b} + \\frac{c}{d}'
            : op === 'subtract'
              ? '\\frac{a}{b} - \\frac{c}{d}'
              : op === 'multiply'
                ? '\\frac{a}{b} \\times \\frac{c}{d}'
                : '\\frac{a}{b} \\div \\frac{c}{d}',
        fields: [
          { key: 'a', label: '1st numerator (a)', kind: 'integer' as const, placeholder: 'e.g. 1' },
          { key: 'b', label: '1st denominator (b)', kind: 'integer' as const, placeholder: 'e.g. 2' },
          { key: 'c', label: '2nd numerator (c)', kind: 'integer' as const, placeholder: 'e.g. 1' },
          { key: 'd', label: '2nd denominator (d)', kind: 'integer' as const, placeholder: 'e.g. 3' },
        ],
        solve: (v: Record<string, number>): FormulaResult => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const c = reqNum(v, 'c');
          const d = reqNum(v, 'd');
          if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c) || !Number.isInteger(d)) {
            return { ok: false, error: 'Use whole numbers for numerators and denominators.' };
          }
          if (b === 0 || d === 0) {
            return { ok: false, error: 'Cannot divide by zero: denominators must not be 0.' };
          }
          if (op === 'divide' && c === 0) {
            return { ok: false, error: 'Cannot divide by zero: the second fraction equals 0.' };
          }
          const rawNum =
            op === 'add'
              ? a * d + c * b
              : op === 'subtract'
                ? a * d - c * b
                : op === 'multiply'
                  ? a * c
                  : a * d;
          const rawDen = op === 'multiply' ? b * d : op === 'divide' ? b * c : b * d;
          const simp = simplifyFraction(rawNum, rawDen);
          const dec = formatDecimal(simp.num / simp.den, 4);
          const text = simp.den === 1 ? `${simp.num}` : `${simp.num}/${simp.den} (≈ ${dec})`;
          const sym = op === 'add' ? '+' : op === 'subtract' ? '−' : op === 'multiply' ? '×' : '÷';
          return {
            ok: true,
            answer: text,
            steps: [
              `Expression: ${a}/${b} ${sym} ${c}/${d}`,
              `Before simplifying: ${rawNum}/${rawDen}`,
              `Simplified: ${text}`,
            ],
          };
        },
      })),
    ],
  },
  {
    id: 'simple-interest',
    name: 'Simple interest',
    category: 'money-science',
    summary: 'Find interest & total, principal, rate, or time.',
    latex: 'I = \\frac{PRT}{100}',
    keywords: ['simple interest', 'money', 'principal', 'rate', 'time', 'bank'],
    example: { targetId: 'interest', values: { p: '1000', r: '5', t: '2' } },
    targets: [
      {
        id: 'interest',
        label: 'Interest & Total',
        latex: 'I = \\frac{PRT}{100},\\; A = P + I',
        fields: [
          { key: 'p', label: 'Principal (P)', placeholder: 'e.g. 1000' },
          { key: 'r', label: 'Rate per year (R)', unit: '%', placeholder: 'e.g. 5' },
          { key: 't', label: 'Time (T)', unit: 'years', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const p = reqNum(v, 'p');
          const r = reqNum(v, 'r');
          const t = reqNum(v, 't');
          if (p < 0 || r < 0 || t < 0) return { ok: false, error: 'Principal, rate, and time cannot be negative.' };
          const interest = (p * r * t) / 100;
          const total = p + interest;
          return {
            ok: true,
            answer: `Interest = ${formatDecimal(interest, 2)}, Total = ${formatDecimal(total, 2)}`,
            steps: [
              'Formula: I = (P × R × T) / 100',
              `Put values in: (${formatDecimal(p)} × ${formatDecimal(r)} × ${formatDecimal(t)}) / 100 = ${formatDecimal(interest, 2)}`,
              `Total: A = P + I = ${formatDecimal(p)} + ${formatDecimal(interest, 2)} = ${formatDecimal(total, 2)}`,
            ],
          };
        },
      },
      {
        id: 'principal',
        label: 'Principal (P)',
        latex: 'P = \\frac{100I}{RT}',
        fields: [
          { key: 'i', label: 'Interest (I)', placeholder: 'e.g. 100' },
          { key: 'r', label: 'Rate (R)', unit: '%', placeholder: 'e.g. 5' },
          { key: 't', label: 'Time (T)', unit: 'years', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const i = reqNum(v, 'i');
          const r = reqNum(v, 'r');
          const t = reqNum(v, 't');
          if (r <= 0 || t <= 0) return { ok: false, error: 'Rate and time must be greater than 0.' };
          const p = (100 * i) / (r * t);
          return {
            ok: true,
            answer: `P = ${formatDecimal(p, 2)}`,
            steps: ['Formula: P = (100 × I) / (R × T)', `Put values in: (100 × ${formatDecimal(i)}) / (${formatDecimal(r)} × ${formatDecimal(t)})`, `Result: P = ${formatDecimal(p, 2)}`],
          };
        },
      },
    ],
  },
  {
    id: 'compound-interest',
    name: 'Compound interest',
    category: 'money-science',
    summary: 'Final amount and compound interest over T years.',
    latex: 'A = P\\left(1 + \\frac{R}{100}\\right)^T',
    keywords: ['compound interest', 'money', 'principal', 'rate', 'time'],
    example: { targetId: 'amount', values: { p: '1000', r: '10', t: '2' } },
    targets: [
      {
        id: 'amount',
        label: 'Amount & Interest',
        latex: 'A = P\\left(1 + \\frac{R}{100}\\right)^T',
        fields: [
          { key: 'p', label: 'Principal (P)', placeholder: 'e.g. 1000' },
          { key: 'r', label: 'Rate per year (R)', unit: '%', placeholder: 'e.g. 10' },
          { key: 't', label: 'Time (T)', unit: 'years', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const p = reqNum(v, 'p');
          const r = reqNum(v, 'r');
          const t = reqNum(v, 't');
          if (p < 0 || r < 0 || t < 0) return { ok: false, error: 'Principal, rate, and time cannot be negative.' };
          const amount = p * (1 + r / 100) ** t;
          const ci = amount - p;
          return {
            ok: true,
            answer: `Amount = ${formatDecimal(amount, 2)}, CI = ${formatDecimal(ci, 2)}`,
            steps: [
              'Formula: A = P(1 + R/100)^T',
              `Put values in: ${formatDecimal(p)} × (1 + ${formatDecimal(r)}/100)^${formatDecimal(t)} = ${formatDecimal(amount, 2)}`,
              `Compound interest: CI = A − P = ${formatDecimal(ci, 2)}`,
            ],
          };
        },
      },
      {
        id: 'principal',
        label: 'Principal (P)',
        latex: 'P = \\frac{A}{(1 + R/100)^T}',
        fields: [
          { key: 'a', label: 'Final amount (A)', placeholder: 'e.g. 1210' },
          { key: 'r', label: 'Rate per year (R)', unit: '%', placeholder: 'e.g. 10' },
          { key: 't', label: 'Time (T)', unit: 'years', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const r = reqNum(v, 'r');
          const t = reqNum(v, 't');
          if (a < 0 || r < 0 || t < 0) return { ok: false, error: 'Values cannot be negative.' };
          const p = a / (1 + r / 100) ** t;
          return {
            ok: true,
            answer: `P = ${formatDecimal(p, 2)}`,
            steps: ['Formula: P = A / (1 + R/100)^T', `Put values in: ${formatDecimal(a)} / (1 + ${formatDecimal(r)}/100)^${formatDecimal(t)}`, `Result: P = ${formatDecimal(p, 2)}`],
          };
        },
      },
    ],
  },
  {
    id: 'profit-loss',
    name: 'Profit & loss',
    category: 'money-science',
    summary: 'Calculate profit, loss, percentage, or selling price.',
    latex: '\\text{Profit \\%} = \\frac{SP - CP}{CP} \\times 100',
    keywords: ['profit', 'loss', 'cost price', 'selling price', 'percent', 'money'],
    example: { targetId: 'profit-or-loss', values: { cp: '200', sp: '250' } },
    targets: [
      {
        id: 'profit-or-loss',
        label: 'Profit / Loss & %',
        latex: '\\% = \\frac{SP - CP}{CP} \\times 100',
        fields: [
          { key: 'cp', label: 'Cost price (CP)', placeholder: 'e.g. 200' },
          { key: 'sp', label: 'Selling price (SP)', placeholder: 'e.g. 250' },
        ],
        solve: (v) => {
          const cp = reqNum(v, 'cp');
          const sp = reqNum(v, 'sp');
          if (cp <= 0) return { ok: false, error: 'Cost price must be greater than 0.' };
          if (sp < 0) return { ok: false, error: 'Selling price cannot be negative.' };
          const diff = sp - cp;
          const pct = (Math.abs(diff) / cp) * 100;
          if (Math.abs(diff) < EPS) {
            return {
              ok: true,
              answer: 'No profit, no loss (0%)',
              steps: [`CP = ${formatDecimal(cp)} and SP = ${formatDecimal(sp)} are equal.`],
            };
          }
          const kind = diff > 0 ? 'Profit' : 'Loss';
          return {
            ok: true,
            answer: `${kind} = ${formatDecimal(Math.abs(diff), 2)} (${formatDecimal(pct, 2)}%)`,
            steps: [
              `${kind} = |SP − CP| = ${formatDecimal(Math.abs(diff), 2)}`,
              `${kind} % = (${formatDecimal(Math.abs(diff), 2)} / ${formatDecimal(cp)}) × 100 = ${formatDecimal(pct, 2)}%`,
            ],
          };
        },
      },
      {
        id: 'sp-from-profit',
        label: 'Selling price (from Profit %)',
        latex: 'SP = CP\\left(1 + \\frac{P}{100}\\right)',
        fields: [
          { key: 'cp', label: 'Cost price (CP)', placeholder: 'e.g. 200' },
          { key: 'pct', label: 'Profit %', unit: '%', placeholder: 'e.g. 25' },
        ],
        solve: (v) => {
          const cp = reqNum(v, 'cp');
          const pct = reqNum(v, 'pct');
          if (cp <= 0 || pct < 0) return { ok: false, error: 'Cost price must be > 0 and profit % cannot be negative.' };
          const sp = cp * (1 + pct / 100);
          return {
            ok: true,
            answer: `SP = ${formatDecimal(sp, 2)}`,
            steps: ['Formula: SP = CP × (1 + Profit% / 100)', `Put values in: ${formatDecimal(cp)} × (1 + ${formatDecimal(pct)} / 100)`, `Result: SP = ${formatDecimal(sp, 2)}`],
          };
        },
      },
    ],
  },
  {
    id: 'speed-distance-time',
    name: 'Speed, distance & time',
    category: 'money-science',
    summary: 'Find speed, distance, or time.',
    latex: 'S = \\frac{D}{T}',
    keywords: ['speed', 'distance', 'time', 'velocity', 'science', 'physics'],
    example: { targetId: 'speed', values: { d: '120', t: '2' } },
    targets: [
      {
        id: 'speed',
        label: 'Speed',
        latex: 'S = \\frac{D}{T}',
        fields: [
          { key: 'd', label: 'Distance (D)', placeholder: 'e.g. 120' },
          { key: 't', label: 'Time (T)', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const d = reqNum(v, 'd');
          const t = reqNum(v, 't');
          if (d < 0) return { ok: false, error: 'Distance cannot be negative.' };
          if (t <= 0) return { ok: false, error: 'Time must be greater than 0.' };
          return {
            ok: true,
            answer: `Speed = ${formatExactOrDecimal(d / t)} units/time`,
            steps: ['Formula: S = D / T', `Put values in: ${formatDecimal(d)} / ${formatDecimal(t)}`, `Result: ${formatExactOrDecimal(d / t)} units/time`],
          };
        },
      },
      {
        id: 'distance',
        label: 'Distance',
        latex: 'D = S \\times T',
        fields: [
          { key: 's', label: 'Speed (S)', placeholder: 'e.g. 60' },
          { key: 't', label: 'Time (T)', placeholder: 'e.g. 2' },
        ],
        solve: (v) => {
          const s = reqNum(v, 's');
          const t = reqNum(v, 't');
          if (s < 0 || t < 0) return { ok: false, error: 'Speed and time cannot be negative.' };
          return {
            ok: true,
            answer: `Distance = ${formatExactOrDecimal(s * t)} units`,
            steps: ['Formula: D = S × T', `Put values in: ${formatDecimal(s)} × ${formatDecimal(t)}`, `Result: ${formatExactOrDecimal(s * t)} units`],
          };
        },
      },
      {
        id: 'time',
        label: 'Time',
        latex: 'T = \\frac{D}{S}',
        fields: [
          { key: 'd', label: 'Distance (D)', placeholder: 'e.g. 120' },
          { key: 's', label: 'Speed (S)', placeholder: 'e.g. 60' },
        ],
        solve: (v) => {
          const d = reqNum(v, 'd');
          const s = reqNum(v, 's');
          if (d < 0) return { ok: false, error: 'Distance cannot be negative.' };
          if (s <= 0) return { ok: false, error: 'Speed must be greater than 0.' };
          return {
            ok: true,
            answer: `Time = ${formatExactOrDecimal(d / s)} time units`,
            steps: ['Formula: T = D / S', `Put values in: ${formatDecimal(d)} / ${formatDecimal(s)}`, `Result: ${formatExactOrDecimal(d / s)} time units`],
          };
        },
      },
    ],
  },
];
