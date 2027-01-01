import {
  EPS,
  formatDecimal,
  formatExactOrDecimal,
  formatPiResult,
  formatSqrtResult,
} from '../exactFormat';
import { reqNum, type FormulaDef } from '../formulaTypes';

function positiveErr(name: string, val: number): string | null {
  if (val <= 0) return `${name} must be greater than 0.`;
  return null;
}

export const GEOMETRY_FORMULAS: readonly FormulaDef[] = [
  {
    id: 'rectangle',
    name: 'Rectangle (area & perimeter)',
    category: 'geometry',
    summary: 'Area, perimeter, or missing length.',
    latex: 'A = l \\times w,\\quad P = 2(l + w)',
    keywords: ['rectangle', 'area', 'perimeter', 'length', 'width'],
    example: { targetId: 'area', values: { l: '8', w: '5' } },
    targets: [
      {
        id: 'area',
        label: 'Area',
        latex: 'A = l \\times w',
        fields: [
          { key: 'l', label: 'Length', unit: 'units', placeholder: 'e.g. 8' },
          { key: 'w', label: 'Width', unit: 'units', placeholder: 'e.g. 5' },
        ],
        solve: (v) => {
          const l = reqNum(v, 'l');
          const w = reqNum(v, 'w');
          const err = positiveErr('Length', l) ?? positiveErr('Width', w);
          if (err) return { ok: false, error: err };
          const area = l * w;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(area)} sq units`,
            steps: [
              'Formula: A = l × w',
              `Put values in: ${formatDecimal(l)} × ${formatDecimal(w)}`,
              `Result: ${formatExactOrDecimal(area)} sq units`,
            ],
          };
        },
      },
      {
        id: 'perimeter',
        label: 'Perimeter',
        latex: 'P = 2(l + w)',
        fields: [
          { key: 'l', label: 'Length', unit: 'units', placeholder: 'e.g. 8' },
          { key: 'w', label: 'Width', unit: 'units', placeholder: 'e.g. 5' },
        ],
        solve: (v) => {
          const l = reqNum(v, 'l');
          const w = reqNum(v, 'w');
          const err = positiveErr('Length', l) ?? positiveErr('Width', w);
          if (err) return { ok: false, error: err };
          const p = 2 * (l + w);
          return {
            ok: true,
            answer: `${formatExactOrDecimal(p)} units`,
            steps: [
              'Formula: P = 2(l + w)',
              `Put values in: 2 × (${formatDecimal(l)} + ${formatDecimal(w)})`,
              `Result: ${formatExactOrDecimal(p)} units`,
            ],
          };
        },
      },
      {
        id: 'length-from-area',
        label: 'Length (from Area)',
        latex: 'l = \\frac{A}{w}',
        fields: [
          { key: 'a', label: 'Area', unit: 'sq units', placeholder: 'e.g. 40' },
          { key: 'w', label: 'Width', unit: 'units', placeholder: 'e.g. 5' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const w = reqNum(v, 'w');
          const err = positiveErr('Area', a) ?? positiveErr('Width', w);
          if (err) return { ok: false, error: err };
          const l = a / w;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(l)} units`,
            steps: [
              'Formula: l = A / w',
              `Put values in: ${formatDecimal(a)} / ${formatDecimal(w)}`,
              `Result: ${formatExactOrDecimal(l)} units`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'square',
    name: 'Square (area & perimeter)',
    category: 'geometry',
    summary: 'Area, perimeter, or side length.',
    latex: 'A = s^2,\\quad P = 4s',
    keywords: ['square', 'area', 'perimeter', 'side'],
    example: { targetId: 'area', values: { s: '6' } },
    targets: [
      {
        id: 'area',
        label: 'Area',
        latex: 'A = s^2',
        fields: [{ key: 's', label: 'Side length (s)', unit: 'units', placeholder: 'e.g. 6' }],
        solve: (v) => {
          const s = reqNum(v, 's');
          if (s <= 0) return { ok: false, error: 'Side length must be greater than 0.' };
          return {
            ok: true,
            answer: `${formatExactOrDecimal(s * s)} sq units`,
            steps: ['Formula: A = s²', `Put values in: ${formatDecimal(s)}²`, `Result: ${formatExactOrDecimal(s * s)} sq units`],
          };
        },
      },
      {
        id: 'perimeter',
        label: 'Perimeter',
        latex: 'P = 4s',
        fields: [{ key: 's', label: 'Side length (s)', unit: 'units', placeholder: 'e.g. 6' }],
        solve: (v) => {
          const s = reqNum(v, 's');
          if (s <= 0) return { ok: false, error: 'Side length must be greater than 0.' };
          return {
            ok: true,
            answer: `${formatExactOrDecimal(4 * s)} units`,
            steps: ['Formula: P = 4s', `Put values in: 4 × ${formatDecimal(s)}`, `Result: ${formatExactOrDecimal(4 * s)} units`],
          };
        },
      },
      {
        id: 'side-from-area',
        label: 'Side (from Area)',
        latex: 's = \\sqrt{A}',
        fields: [{ key: 'a', label: 'Area (A)', unit: 'sq units', placeholder: 'e.g. 36' }],
        solve: (v) => {
          const a = reqNum(v, 'a');
          if (a <= 0) return { ok: false, error: 'Area must be greater than 0.' };
          const ans = formatSqrtResult(a, 'units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: s = √A', `Put values in: s = √${formatDecimal(a)}`, `Result: ${ans}`],
          };
        },
      },
    ],
  },
  {
    id: 'triangle-area',
    name: 'Triangle (area)',
    category: 'geometry',
    summary: 'Find area, base, or height.',
    latex: 'A = \\frac{1}{2}bh',
    keywords: ['triangle', 'area', 'base', 'height'],
    example: { targetId: 'area', values: { b: '10', h: '6' } },
    targets: [
      {
        id: 'area',
        label: 'Area',
        latex: 'A = \\frac{1}{2}bh',
        fields: [
          { key: 'b', label: 'Base (b)', unit: 'units', placeholder: 'e.g. 10' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 6' },
        ],
        solve: (v) => {
          const b = reqNum(v, 'b');
          const h = reqNum(v, 'h');
          const err = positiveErr('Base', b) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const area = 0.5 * b * h;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(area)} sq units`,
            steps: ['Formula: A = ½ × b × h', `Put values in: ½ × ${formatDecimal(b)} × ${formatDecimal(h)}`, `Result: ${formatExactOrDecimal(area)} sq units`],
          };
        },
      },
      {
        id: 'base',
        label: 'Base',
        latex: 'b = \\frac{2A}{h}',
        fields: [
          { key: 'a', label: 'Area (A)', unit: 'sq units', placeholder: 'e.g. 30' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 6' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const h = reqNum(v, 'h');
          const err = positiveErr('Area', a) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const b = (2 * a) / h;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(b)} units`,
            steps: ['Formula: b = 2A / h', `Put values in: (2 × ${formatDecimal(a)}) / ${formatDecimal(h)}`, `Result: ${formatExactOrDecimal(b)} units`],
          };
        },
      },
      {
        id: 'height',
        label: 'Height',
        latex: 'h = \\frac{2A}{b}',
        fields: [
          { key: 'a', label: 'Area (A)', unit: 'sq units', placeholder: 'e.g. 30' },
          { key: 'b', label: 'Base (b)', unit: 'units', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const err = positiveErr('Area', a) ?? positiveErr('Base', b);
          if (err) return { ok: false, error: err };
          const h = (2 * a) / b;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(h)} units`,
            steps: ['Formula: h = 2A / b', `Put values in: (2 × ${formatDecimal(a)}) / ${formatDecimal(b)}`, `Result: ${formatExactOrDecimal(h)} units`],
          };
        },
      },
    ],
  },
  {
    id: 'parallelogram-trapezium',
    name: 'Parallelogram & Trapezium',
    category: 'geometry',
    summary: 'Area of parallelogram (bh) or trapezium (½(a + b)h).',
    latex: 'A = bh,\\quad A = \\frac{1}{2}(a + b)h',
    keywords: ['parallelogram', 'trapezium', 'trapezoid', 'area'],
    example: { targetId: 'trapezium-area', values: { a: '6', b: '10', h: '4' } },
    targets: [
      {
        id: 'parallelogram-area',
        label: 'Parallelogram area',
        latex: 'A = bh',
        fields: [
          { key: 'b', label: 'Base (b)', unit: 'units', placeholder: 'e.g. 8' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 5' },
        ],
        solve: (v) => {
          const b = reqNum(v, 'b');
          const h = reqNum(v, 'h');
          const err = positiveErr('Base', b) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          return {
            ok: true,
            answer: `${formatExactOrDecimal(b * h)} sq units`,
            steps: ['Formula: A = b × h', `Put values in: ${formatDecimal(b)} × ${formatDecimal(h)}`, `Result: ${formatExactOrDecimal(b * h)} sq units`],
          };
        },
      },
      {
        id: 'trapezium-area',
        label: 'Trapezium area',
        latex: 'A = \\frac{1}{2}(a + b)h',
        fields: [
          { key: 'a', label: 'Top parallel side (a)', unit: 'units', placeholder: 'e.g. 6' },
          { key: 'b', label: 'Bottom parallel side (b)', unit: 'units', placeholder: 'e.g. 10' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const h = reqNum(v, 'h');
          const err = positiveErr('Side a', a) ?? positiveErr('Side b', b) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const area = 0.5 * (a + b) * h;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(area)} sq units`,
            steps: ['Formula: A = ½(a + b)h', `Put values in: ½(${formatDecimal(a)} + ${formatDecimal(b)}) × ${formatDecimal(h)}`, `Result: ${formatExactOrDecimal(area)} sq units`],
          };
        },
      },
    ],
  },
  {
    id: 'circle',
    name: 'Circle (area & circumference)',
    category: 'geometry',
    summary: 'Find area, circumference, or radius from either.',
    latex: 'A = \\pi r^2,\\quad C = 2\\pi r',
    keywords: ['circle', 'area', 'circumference', 'radius', 'pi'],
    example: { targetId: 'area', values: { r: '5' } },
    targets: [
      {
        id: 'area',
        label: 'Area (from radius)',
        latex: 'A = \\pi r^2',
        fields: [{ key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 5' }],
        solve: (v) => {
          const r = reqNum(v, 'r');
          if (r <= 0) return { ok: false, error: 'Radius must be greater than 0.' };
          const area = Math.PI * r * r;
          const ans = formatPiResult(area, 'sq units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: A = πr²', `Put values in: π × ${formatDecimal(r)}² = ${formatDecimal(r * r)}π`, `Result: ${ans}`],
          };
        },
      },
      {
        id: 'circumference',
        label: 'Circumference (from radius)',
        latex: 'C = 2\\pi r',
        fields: [{ key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 5' }],
        solve: (v) => {
          const r = reqNum(v, 'r');
          if (r <= 0) return { ok: false, error: 'Radius must be greater than 0.' };
          const c = 2 * Math.PI * r;
          const ans = formatPiResult(c, 'units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: C = 2πr', `Put values in: 2 × π × ${formatDecimal(r)}`, `Result: ${ans}`],
          };
        },
      },
      {
        id: 'radius-from-area',
        label: 'Radius (from area)',
        latex: 'r = \\sqrt{\\frac{A}{\\pi}}',
        fields: [{ key: 'a', label: 'Area (A)', unit: 'sq units', placeholder: 'e.g. 78.54' }],
        solve: (v) => {
          const a = reqNum(v, 'a');
          if (a <= 0) return { ok: false, error: 'Area must be greater than 0.' };
          const r = Math.sqrt(a / Math.PI);
          return {
            ok: true,
            answer: `${formatDecimal(r)} units`,
            steps: ['Formula: r = √(A / π)', `Put values in: √(${formatDecimal(a)} / π)`, `Result: ${formatDecimal(r)} units`],
          };
        },
      },
      {
        id: 'radius-from-circumference',
        label: 'Radius (from circumference)',
        latex: 'r = \\frac{C}{2\\pi}',
        fields: [{ key: 'c', label: 'Circumference (C)', unit: 'units', placeholder: 'e.g. 31.42' }],
        solve: (v) => {
          const c = reqNum(v, 'c');
          if (c <= 0) return { ok: false, error: 'Circumference must be greater than 0.' };
          const r = c / (2 * Math.PI);
          return {
            ok: true,
            answer: `${formatDecimal(r)} units`,
            steps: ['Formula: r = C / (2π)', `Put values in: ${formatDecimal(c)} / (2π)`, `Result: ${formatDecimal(r)} units`],
          };
        },
      },
    ],
  },
  {
    id: 'heron',
    name: "Heron's formula",
    category: 'geometry',
    summary: 'Triangle area from all three sides a, b, and c.',
    latex: 'A = \\sqrt{s(s-a)(s-b)(s-c)}',
    keywords: ['heron', 'triangle', 'area', 'three sides', 'semi-perimeter'],
    example: { targetId: 'area', values: { a: '3', b: '4', c: '5' } },
    targets: [
      {
        id: 'area',
        label: 'Area',
        latex: 's = \\frac{a+b+c}{2},\\; A = \\sqrt{s(s-a)(s-b)(s-c)}',
        fields: [
          { key: 'a', label: 'Side a', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'b', label: 'Side b', unit: 'units', placeholder: 'e.g. 4' },
          { key: 'c', label: 'Side c', unit: 'units', placeholder: 'e.g. 5' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const c = reqNum(v, 'c');
          const err = positiveErr('Side a', a) ?? positiveErr('Side b', b) ?? positiveErr('Side c', c);
          if (err) return { ok: false, error: err };
          if (a + b <= c + EPS || a + c <= b + EPS || b + c <= a + EPS) {
            return {
              ok: false,
              error: 'Impossible triangle: any two sides added together must be longer than the third side.',
            };
          }
          const s = (a + b + c) / 2;
          const under = s * (s - a) * (s - b) * (s - c);
          const ans = formatSqrtResult(under, 'sq units');
          return {
            ok: true,
            answer: ans,
            steps: [
              `Semi-perimeter: s = (${formatDecimal(a)} + ${formatDecimal(b)} + ${formatDecimal(c)}) / 2 = ${formatDecimal(s)}`,
              `Put values in: √(${formatDecimal(s)} × ${formatDecimal(s - a)} × ${formatDecimal(s - b)} × ${formatDecimal(s - c)}) = √${formatDecimal(under)}`,
              `Result: ${ans}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'cube',
    name: 'Cube (volume & surface area)',
    category: 'geometry',
    summary: 'Volume, surface area, or edge length.',
    latex: 'V = s^3,\\quad SA = 6s^2',
    keywords: ['cube', 'volume', 'surface area', '3d'],
    example: { targetId: 'volume', values: { s: '4' } },
    targets: [
      {
        id: 'volume',
        label: 'Volume',
        latex: 'V = s^3',
        fields: [{ key: 's', label: 'Side (s)', unit: 'units', placeholder: 'e.g. 4' }],
        solve: (v) => {
          const s = reqNum(v, 's');
          if (s <= 0) return { ok: false, error: 'Side length must be greater than 0.' };
          return {
            ok: true,
            answer: `${formatExactOrDecimal(s ** 3)} cubic units`,
            steps: ['Formula: V = s³', `Put values in: ${formatDecimal(s)}³`, `Result: ${formatExactOrDecimal(s ** 3)} cubic units`],
          };
        },
      },
      {
        id: 'surface-area',
        label: 'Surface area',
        latex: 'SA = 6s^2',
        fields: [{ key: 's', label: 'Side (s)', unit: 'units', placeholder: 'e.g. 4' }],
        solve: (v) => {
          const s = reqNum(v, 's');
          if (s <= 0) return { ok: false, error: 'Side length must be greater than 0.' };
          return {
            ok: true,
            answer: `${formatExactOrDecimal(6 * s * s)} sq units`,
            steps: ['Formula: SA = 6s²', `Put values in: 6 × ${formatDecimal(s)}²`, `Result: ${formatExactOrDecimal(6 * s * s)} sq units`],
          };
        },
      },
      {
        id: 'side-from-volume',
        label: 'Side (from Volume)',
        latex: 's = \\sqrt[3]{V}',
        fields: [{ key: 'v', label: 'Volume (V)', unit: 'cubic units', placeholder: 'e.g. 64' }],
        solve: (v) => {
          const vol = reqNum(v, 'v');
          if (vol <= 0) return { ok: false, error: 'Volume must be greater than 0.' };
          const s = Math.cbrt(vol);
          return {
            ok: true,
            answer: `${formatDecimal(s)} units`,
            steps: ['Formula: s = ∛V', `Put values in: ∛${formatDecimal(vol)}`, `Result: ${formatDecimal(s)} units`],
          };
        },
      },
    ],
  },
  {
    id: 'cuboid',
    name: 'Cuboid (volume & surface area)',
    category: 'geometry',
    summary: 'Rectangular box volume and total surface area.',
    latex: 'V = lwh,\\quad SA = 2(lw + lh + wh)',
    keywords: ['cuboid', 'box', 'rectangular prism', 'volume', 'surface area'],
    example: { targetId: 'volume', values: { l: '5', w: '4', h: '3' } },
    targets: [
      {
        id: 'volume',
        label: 'Volume',
        latex: 'V = lwh',
        fields: [
          { key: 'l', label: 'Length (l)', unit: 'units', placeholder: 'e.g. 5' },
          { key: 'w', label: 'Width (w)', unit: 'units', placeholder: 'e.g. 4' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 3' },
        ],
        solve: (v) => {
          const l = reqNum(v, 'l');
          const w = reqNum(v, 'w');
          const h = reqNum(v, 'h');
          const err = positiveErr('Length', l) ?? positiveErr('Width', w) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          return {
            ok: true,
            answer: `${formatExactOrDecimal(l * w * h)} cubic units`,
            steps: ['Formula: V = l × w × h', `Put values in: ${formatDecimal(l)} × ${formatDecimal(w)} × ${formatDecimal(h)}`, `Result: ${formatExactOrDecimal(l * w * h)} cubic units`],
          };
        },
      },
      {
        id: 'surface-area',
        label: 'Surface area',
        latex: 'SA = 2(lw + lh + wh)',
        fields: [
          { key: 'l', label: 'Length (l)', unit: 'units', placeholder: 'e.g. 5' },
          { key: 'w', label: 'Width (w)', unit: 'units', placeholder: 'e.g. 4' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 3' },
        ],
        solve: (v) => {
          const l = reqNum(v, 'l');
          const w = reqNum(v, 'w');
          const h = reqNum(v, 'h');
          const err = positiveErr('Length', l) ?? positiveErr('Width', w) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const sa = 2 * (l * w + l * h + w * h);
          return {
            ok: true,
            answer: `${formatExactOrDecimal(sa)} sq units`,
            steps: ['Formula: SA = 2(lw + lh + wh)', `Put values in: 2(${formatDecimal(l * w)} + ${formatDecimal(l * h)} + ${formatDecimal(w * h)})`, `Result: ${formatExactOrDecimal(sa)} sq units`],
          };
        },
      },
    ],
  },
  {
    id: 'cylinder',
    name: 'Cylinder (volume & surface area)',
    category: 'geometry',
    summary: 'Volume, total surface area, or curved surface area.',
    latex: 'V = \\pi r^2 h,\\quad SA = 2\\pi r(r + h)',
    keywords: ['cylinder', 'volume', 'surface area', 'curved', '3d'],
    example: { targetId: 'volume', values: { r: '3', h: '7' } },
    targets: [
      {
        id: 'volume',
        label: 'Volume',
        latex: 'V = \\pi r^2 h',
        fields: [
          { key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 7' },
        ],
        solve: (v) => {
          const r = reqNum(v, 'r');
          const h = reqNum(v, 'h');
          const err = positiveErr('Radius', r) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const ans = formatPiResult(Math.PI * r * r * h, 'cubic units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: V = πr²h', `Put values in: π × ${formatDecimal(r)}² × ${formatDecimal(h)}`, `Result: ${ans}`],
          };
        },
      },
      {
        id: 'surface-area',
        label: 'Total surface area',
        latex: 'SA = 2\\pi r(r + h)',
        fields: [
          { key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 7' },
        ],
        solve: (v) => {
          const r = reqNum(v, 'r');
          const h = reqNum(v, 'h');
          const err = positiveErr('Radius', r) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const ans = formatPiResult(2 * Math.PI * r * (r + h), 'sq units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: SA = 2πr(r + h)', `Put values in: 2π × ${formatDecimal(r)} × (${formatDecimal(r)} + ${formatDecimal(h)})`, `Result: ${ans}`],
          };
        },
      },
      {
        id: 'curved-area',
        label: 'Curved surface area',
        latex: 'CSA = 2\\pi rh',
        fields: [
          { key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 7' },
        ],
        solve: (v) => {
          const r = reqNum(v, 'r');
          const h = reqNum(v, 'h');
          const err = positiveErr('Radius', r) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const ans = formatPiResult(2 * Math.PI * r * h, 'sq units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: CSA = 2πrh', `Put values in: 2π × ${formatDecimal(r)} × ${formatDecimal(h)}`, `Result: ${ans}`],
          };
        },
      },
    ],
  },
  {
    id: 'cone',
    name: 'Cone (volume & surface area)',
    category: 'geometry',
    summary: 'Volume, surface area, and slant height.',
    latex: 'V = \\frac{1}{3}\\pi r^2 h,\\quad l = \\sqrt{r^2 + h^2}',
    keywords: ['cone', 'volume', 'surface area', 'slant height', '3d'],
    example: { targetId: 'volume', values: { r: '3', h: '4' } },
    targets: [
      {
        id: 'volume',
        label: 'Volume',
        latex: 'V = \\frac{1}{3}\\pi r^2 h',
        fields: [
          { key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const r = reqNum(v, 'r');
          const h = reqNum(v, 'h');
          const err = positiveErr('Radius', r) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const ans = formatPiResult((Math.PI * r * r * h) / 3, 'cubic units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: V = ⅓πr²h', `Put values in: ⅓ × π × ${formatDecimal(r)}² × ${formatDecimal(h)}`, `Result: ${ans}`],
          };
        },
      },
      {
        id: 'surface-area',
        label: 'Total surface area',
        latex: 'SA = \\pi r(r + \\sqrt{r^2 + h^2})',
        fields: [
          { key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const r = reqNum(v, 'r');
          const h = reqNum(v, 'h');
          const err = positiveErr('Radius', r) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const l = Math.sqrt(r * r + h * h);
          const ans = formatPiResult(Math.PI * r * (r + l), 'sq units');
          return {
            ok: true,
            answer: ans,
            steps: [
              `Slant height: l = √(${formatDecimal(r)}² + ${formatDecimal(h)}²) = ${formatDecimal(l)}`,
              `Formula: SA = πr(r + l)`,
              `Result: ${ans}`,
            ],
          };
        },
      },
      {
        id: 'slant-height',
        label: 'Slant height (l)',
        latex: 'l = \\sqrt{r^2 + h^2}',
        fields: [
          { key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const r = reqNum(v, 'r');
          const h = reqNum(v, 'h');
          const err = positiveErr('Radius', r) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const ans = formatSqrtResult(r * r + h * h, 'units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: l = √(r² + h²)', `Put values in: √(${formatDecimal(r)}² + ${formatDecimal(h)}²)`, `Result: ${ans}`],
          };
        },
      },
    ],
  },
  {
    id: 'sphere',
    name: 'Sphere (volume & surface area)',
    category: 'geometry',
    summary: 'Volume, surface area, or radius.',
    latex: 'V = \\frac{4}{3}\\pi r^3,\\quad SA = 4\\pi r^2',
    keywords: ['sphere', 'ball', 'volume', 'surface area', '3d'],
    example: { targetId: 'volume', values: { r: '3' } },
    targets: [
      {
        id: 'volume',
        label: 'Volume',
        latex: 'V = \\frac{4}{3}\\pi r^3',
        fields: [{ key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' }],
        solve: (v) => {
          const r = reqNum(v, 'r');
          if (r <= 0) return { ok: false, error: 'Radius must be greater than 0.' };
          const ans = formatPiResult((4 / 3) * Math.PI * r ** 3, 'cubic units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: V = (4/3)πr³', `Put values in: (4/3) × π × ${formatDecimal(r)}³`, `Result: ${ans}`],
          };
        },
      },
      {
        id: 'surface-area',
        label: 'Surface area',
        latex: 'SA = 4\\pi r^2',
        fields: [{ key: 'r', label: 'Radius (r)', unit: 'units', placeholder: 'e.g. 3' }],
        solve: (v) => {
          const r = reqNum(v, 'r');
          if (r <= 0) return { ok: false, error: 'Radius must be greater than 0.' };
          const ans = formatPiResult(4 * Math.PI * r * r, 'sq units');
          return {
            ok: true,
            answer: ans,
            steps: ['Formula: SA = 4πr²', `Put values in: 4 × π × ${formatDecimal(r)}²`, `Result: ${ans}`],
          };
        },
      },
      {
        id: 'radius-from-area',
        label: 'Radius (from Surface area)',
        latex: 'r = \\sqrt{\\frac{SA}{4\\pi}}',
        fields: [{ key: 'sa', label: 'Surface area (SA)', unit: 'sq units', placeholder: 'e.g. 113.1' }],
        solve: (v) => {
          const sa = reqNum(v, 'sa');
          if (sa <= 0) return { ok: false, error: 'Surface area must be greater than 0.' };
          const r = Math.sqrt(sa / (4 * Math.PI));
          return {
            ok: true,
            answer: `${formatDecimal(r)} units`,
            steps: ['Formula: r = √(SA / 4π)', `Put values in: √(${formatDecimal(sa)} / 4π)`, `Result: ${formatDecimal(r)} units`],
          };
        },
      },
    ],
  },
  {
    id: 'pyramid',
    name: 'Square pyramid (volume & surface area)',
    category: 'geometry',
    summary: 'Volume and total surface area of a square-base pyramid.',
    latex: 'V = \\frac{1}{3}b^2 h,\\quad SA = b^2 + 2b\\sqrt{(b/2)^2 + h^2}',
    keywords: ['pyramid', 'volume', 'surface area', '3d'],
    example: { targetId: 'volume', values: { b: '6', h: '4' } },
    targets: [
      {
        id: 'volume',
        label: 'Volume',
        latex: 'V = \\frac{1}{3}b^2 h',
        fields: [
          { key: 'b', label: 'Base edge (b)', unit: 'units', placeholder: 'e.g. 6' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const b = reqNum(v, 'b');
          const h = reqNum(v, 'h');
          const err = positiveErr('Base edge', b) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const vol = (b * b * h) / 3;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(vol)} cubic units`,
            steps: ['Formula: V = ⅓ × b² × h', `Put values in: ⅓ × ${formatDecimal(b)}² × ${formatDecimal(h)}`, `Result: ${formatExactOrDecimal(vol)} cubic units`],
          };
        },
      },
      {
        id: 'surface-area',
        label: 'Total surface area',
        latex: 'SA = b^2 + 2bl',
        fields: [
          { key: 'b', label: 'Base edge (b)', unit: 'units', placeholder: 'e.g. 6' },
          { key: 'h', label: 'Height (h)', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const b = reqNum(v, 'b');
          const h = reqNum(v, 'h');
          const err = positiveErr('Base edge', b) ?? positiveErr('Height', h);
          if (err) return { ok: false, error: err };
          const l = Math.sqrt((b / 2) ** 2 + h * h);
          const sa = b * b + 2 * b * l;
          return {
            ok: true,
            answer: `${formatExactOrDecimal(sa)} sq units`,
            steps: [
              `Slant height: l = √((${formatDecimal(b)}/2)² + ${formatDecimal(h)}²) = ${formatDecimal(l)}`,
              `SA = b² + 2bl = ${formatDecimal(b * b)} + ${formatDecimal(2 * b * l)}`,
              `Result: ${formatExactOrDecimal(sa)} sq units`,
            ],
          };
        },
      },
    ],
  },
];
