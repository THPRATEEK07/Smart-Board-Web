import {
  degToRad,
  EPS,
  formatDecimal,
  formatSqrtResult,
  radToDeg,
} from '../exactFormat';
import { reqNum, type FormulaDef } from '../formulaTypes';

export const TRIG_FORMULAS: readonly FormulaDef[] = [
  {
    id: 'pythagoras',
    name: 'Pythagoras theorem',
    category: 'trigonometry',
    summary: 'Find hypotenuse c or a shorter side of a right triangle.',
    latex: 'a^2 + b^2 = c^2',
    keywords: ['pythagoras', 'right triangle', 'hypotenuse', 'side'],
    example: { targetId: 'c', values: { a: '3', b: '4' } },
    targets: [
      {
        id: 'c',
        label: 'Hypotenuse (c)',
        latex: 'c = \\sqrt{a^2 + b^2}',
        fields: [
          { key: 'a', label: 'Side a', unit: 'units', placeholder: 'e.g. 3' },
          { key: 'b', label: 'Side b', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          if (a <= 0 || b <= 0) {
            return { ok: false, error: 'Both sides must be greater than 0.' };
          }
          const cSq = a * a + b * b;
          const ans = formatSqrtResult(cSq, 'units');
          return {
            ok: true,
            answer: `c = ${ans}`,
            steps: [
              'Formula: c = √(a² + b²)',
              `Put values in: √(${formatDecimal(a)}² + ${formatDecimal(b)}²) = √${formatDecimal(cSq)}`,
              `Result: c = ${ans}`,
            ],
          };
        },
      },
      {
        id: 'a',
        label: 'Shorter side (a)',
        latex: 'a = \\sqrt{c^2 - b^2}',
        fields: [
          { key: 'c', label: 'Hypotenuse (c)', unit: 'units', placeholder: 'e.g. 5' },
          { key: 'b', label: 'Known side (b)', unit: 'units', placeholder: 'e.g. 4' },
        ],
        solve: (v) => {
          const c = reqNum(v, 'c');
          const b = reqNum(v, 'b');
          if (c <= 0 || b <= 0) {
            return { ok: false, error: 'Both sides must be greater than 0.' };
          }
          if (c <= b + EPS) {
            return {
              ok: false,
              error: 'Impossible right triangle: hypotenuse c must be longer than side b.',
            };
          }
          const aSq = c * c - b * b;
          const ans = formatSqrtResult(aSq, 'units');
          return {
            ok: true,
            answer: `a = ${ans}`,
            steps: [
              'Formula: a = √(c² − b²)',
              `Put values in: √(${formatDecimal(c)}² − ${formatDecimal(b)}²) = √${formatDecimal(aSq)}`,
              `Result: a = ${ans}`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'right-trig',
    name: 'Right-triangle trig (sin, cos, tan)',
    category: 'trigonometry',
    summary: 'Angles are in degrees (°). Solve for a side or angle.',
    latex: '\\sin\\theta = \\frac{O}{H},\\; \\cos\\theta = \\frac{A}{H},\\; \\tan\\theta = \\frac{O}{A}',
    keywords: ['sin', 'cos', 'tan', 'sohcahtoa', 'trig', 'degrees', 'right triangle'],
    example: { targetId: 'opposite-sin', values: { theta: '30', h: '10' } },
    targets: [
      {
        id: 'opposite-sin',
        label: 'Opposite (from sin θ, H)',
        latex: 'O = H \\sin\\theta',
        fields: [
          { key: 'theta', label: 'Angle θ', unit: '°', placeholder: 'e.g. 30' },
          { key: 'h', label: 'Hypotenuse (H)', unit: 'units', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const theta = reqNum(v, 'theta');
          const h = reqNum(v, 'h');
          if (theta <= 0 || theta >= 90) {
            return { ok: false, error: 'Angle θ in a right triangle must be between 0° and 90°.' };
          }
          if (h <= 0) return { ok: false, error: 'Hypotenuse must be greater than 0.' };
          const opp = h * Math.sin(degToRad(theta));
          return {
            ok: true,
            answer: `O = ${formatDecimal(opp)} units`,
            steps: [
              'Formula: Opposite = Hypotenuse × sin(θ°)',
              `Put values in: ${formatDecimal(h)} × sin(${formatDecimal(theta)}°)`,
              `Result: ${formatDecimal(opp)} units`,
            ],
          };
        },
      },
      {
        id: 'adjacent-cos',
        label: 'Adjacent (from cos θ, H)',
        latex: 'A = H \\cos\\theta',
        fields: [
          { key: 'theta', label: 'Angle θ', unit: '°', placeholder: 'e.g. 60' },
          { key: 'h', label: 'Hypotenuse (H)', unit: 'units', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const theta = reqNum(v, 'theta');
          const h = reqNum(v, 'h');
          if (theta <= 0 || theta >= 90) {
            return { ok: false, error: 'Angle θ in a right triangle must be between 0° and 90°.' };
          }
          if (h <= 0) return { ok: false, error: 'Hypotenuse must be greater than 0.' };
          const adj = h * Math.cos(degToRad(theta));
          return {
            ok: true,
            answer: `A = ${formatDecimal(adj)} units`,
            steps: [
              'Formula: Adjacent = Hypotenuse × cos(θ°)',
              `Put values in: ${formatDecimal(h)} × cos(${formatDecimal(theta)}°)`,
              `Result: ${formatDecimal(adj)} units`,
            ],
          };
        },
      },
      {
        id: 'opposite-tan',
        label: 'Opposite (from tan θ, A)',
        latex: 'O = A \\tan\\theta',
        fields: [
          { key: 'theta', label: 'Angle θ', unit: '°', placeholder: 'e.g. 45' },
          { key: 'a', label: 'Adjacent (A)', unit: 'units', placeholder: 'e.g. 7' },
        ],
        solve: (v) => {
          const theta = reqNum(v, 'theta');
          const a = reqNum(v, 'a');
          if (theta <= 0 || theta >= 90) {
            return { ok: false, error: 'Angle θ in a right triangle must be between 0° and 90°.' };
          }
          if (a <= 0) return { ok: false, error: 'Adjacent side must be greater than 0.' };
          const opp = a * Math.tan(degToRad(theta));
          return {
            ok: true,
            answer: `O = ${formatDecimal(opp)} units`,
            steps: [
              'Formula: Opposite = Adjacent × tan(θ°)',
              `Put values in: ${formatDecimal(a)} × tan(${formatDecimal(theta)}°)`,
              `Result: ${formatDecimal(opp)} units`,
            ],
          };
        },
      },
      {
        id: 'angle-sin',
        label: 'Angle θ° (from O, H)',
        latex: '\\theta = \\sin^{-1}\\left(\\frac{O}{H}\\right)',
        fields: [
          { key: 'o', label: 'Opposite (O)', unit: 'units', placeholder: 'e.g. 5' },
          { key: 'h', label: 'Hypotenuse (H)', unit: 'units', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const o = reqNum(v, 'o');
          const h = reqNum(v, 'h');
          if (o <= 0 || h <= 0) return { ok: false, error: 'Both sides must be greater than 0.' };
          if (o >= h) {
            return { ok: false, error: 'Impossible right triangle: opposite must be shorter than hypotenuse.' };
          }
          const deg = radToDeg(Math.asin(o / h));
          return {
            ok: true,
            answer: `θ = ${formatDecimal(deg, 2)}°`,
            steps: [
              'Formula: θ = sin⁻¹(O / H)',
              `Put values in: sin⁻¹(${formatDecimal(o)} / ${formatDecimal(h)})`,
              `Result: ${formatDecimal(deg, 2)}°`,
            ],
          };
        },
      },
      {
        id: 'angle-cos',
        label: 'Angle θ° (from A, H)',
        latex: '\\theta = \\cos^{-1}\\left(\\frac{A}{H}\\right)',
        fields: [
          { key: 'a', label: 'Adjacent (A)', unit: 'units', placeholder: 'e.g. 5' },
          { key: 'h', label: 'Hypotenuse (H)', unit: 'units', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const h = reqNum(v, 'h');
          if (a <= 0 || h <= 0) return { ok: false, error: 'Both sides must be greater than 0.' };
          if (a >= h) {
            return { ok: false, error: 'Impossible right triangle: adjacent must be shorter than hypotenuse.' };
          }
          const deg = radToDeg(Math.acos(a / h));
          return {
            ok: true,
            answer: `θ = ${formatDecimal(deg, 2)}°`,
            steps: [
              'Formula: θ = cos⁻¹(A / H)',
              `Put values in: cos⁻¹(${formatDecimal(a)} / ${formatDecimal(h)})`,
              `Result: ${formatDecimal(deg, 2)}°`,
            ],
          };
        },
      },
      {
        id: 'angle-tan',
        label: 'Angle θ° (from O, A)',
        latex: '\\theta = \\tan^{-1}\\left(\\frac{O}{A}\\right)',
        fields: [
          { key: 'o', label: 'Opposite (O)', unit: 'units', placeholder: 'e.g. 10' },
          { key: 'a', label: 'Adjacent (A)', unit: 'units', placeholder: 'e.g. 10' },
        ],
        solve: (v) => {
          const o = reqNum(v, 'o');
          const a = reqNum(v, 'a');
          if (o <= 0 || a <= 0) return { ok: false, error: 'Both sides must be greater than 0.' };
          const deg = radToDeg(Math.atan(o / a));
          return {
            ok: true,
            answer: `θ = ${formatDecimal(deg, 2)}°`,
            steps: [
              'Formula: θ = tan⁻¹(O / A)',
              `Put values in: tan⁻¹(${formatDecimal(o)} / ${formatDecimal(a)})`,
              `Result: ${formatDecimal(deg, 2)}°`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'sine-rule',
    name: 'Sine rule',
    category: 'trigonometry',
    summary: 'Degrees (°). Shows both answers in the ambiguous SSA case.',
    latex: '\\frac{a}{\\sin A} = \\frac{b}{\\sin B}',
    keywords: ['sine rule', 'law of sines', 'ambiguous', 'triangle', 'degrees'],
    example: { targetId: 'angle-a', values: { a: '10', b: '7', B: '30' } },
    targets: [
      {
        id: 'side-a',
        label: 'Side a',
        latex: 'a = \\frac{b \\sin A}{\\sin B}',
        fields: [
          { key: 'b', label: 'Known side b', unit: 'units', placeholder: 'e.g. 10' },
          { key: 'A', label: 'Angle A', unit: '°', placeholder: 'e.g. 45' },
          { key: 'B', label: 'Angle B', unit: '°', placeholder: 'e.g. 30' },
        ],
        solve: (v) => {
          const b = reqNum(v, 'b');
          const A = reqNum(v, 'A');
          const B = reqNum(v, 'B');
          if (b <= 0) return { ok: false, error: 'Side b must be greater than 0.' };
          if (A <= 0 || B <= 0 || A + B >= 180) {
            return { ok: false, error: 'Impossible triangle: angles A and B must be positive and add to less than 180°.' };
          }
          const a = (b * Math.sin(degToRad(A))) / Math.sin(degToRad(B));
          return {
            ok: true,
            answer: `a = ${formatDecimal(a)} units`,
            steps: [
              'Formula: a = (b × sin A°) / sin B°',
              `Put values in: (${formatDecimal(b)} × sin(${formatDecimal(A)}°)) / sin(${formatDecimal(B)}°)`,
              `Result: a = ${formatDecimal(a)} units`,
            ],
          };
        },
      },
      {
        id: 'angle-a',
        label: 'Angle A (°) — checks ambiguous case',
        latex: '\\sin A = \\frac{a \\sin B}{b}',
        fields: [
          { key: 'a', label: 'Side a (opposite A)', unit: 'units', placeholder: 'e.g. 7' },
          { key: 'b', label: 'Side b (opposite B)', unit: 'units', placeholder: 'e.g. 10' },
          { key: 'B', label: 'Angle B', unit: '°', placeholder: 'e.g. 30' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const B = reqNum(v, 'B');
          if (a <= 0 || b <= 0) {
            return { ok: false, error: 'Sides a and b must be greater than 0.' };
          }
          if (B <= 0 || B >= 180) {
            return { ok: false, error: 'Angle B must be between 0° and 180°.' };
          }
          const sinA = (a * Math.sin(degToRad(B))) / b;
          if (sinA > 1 + EPS) {
            return {
              ok: false,
              error: `Impossible triangle: sin(A) = ${formatDecimal(sinA)} is greater than 1.`,
            };
          }
          if (Math.abs(sinA - 1) <= 1e-6) {
            return {
              ok: true,
              answer: 'A = 90°',
              secondary: 'Right triangle (one solution).',
              steps: [
                'Formula: sin A = (a × sin B°) / b',
                `sin A = (${formatDecimal(a)} × sin(${formatDecimal(B)}°)) / ${formatDecimal(b)} = 1`,
                'Result: A = 90°',
              ],
            };
          }
          const a1 = radToDeg(Math.asin(Math.min(1, sinA)));
          const a2 = 180 - a1;
          const canHaveSecond = a2 + B < 180 - EPS && Math.abs(a2 - a1) > 1e-4;
          if (canHaveSecond) {
            const c1 = 180 - B - a1;
            const c2 = 180 - B - a2;
            return {
              ok: true,
              answer: `A₁ = ${formatDecimal(a1, 2)}° or A₂ = ${formatDecimal(a2, 2)}°`,
              secondary: `Ambiguous case: both angles form valid triangles (C₁ = ${formatDecimal(c1, 2)}°, C₂ = ${formatDecimal(c2, 2)}°).`,
              steps: [
                `sin A = (${formatDecimal(a)} × sin(${formatDecimal(B)}°)) / ${formatDecimal(b)} = ${formatDecimal(sinA, 4)}`,
                `First (acute) angle: A₁ = sin⁻¹(${formatDecimal(sinA, 4)}) = ${formatDecimal(a1, 2)}°`,
                `Second (obtuse) angle: A₂ = 180° − ${formatDecimal(a1, 2)}° = ${formatDecimal(a2, 2)}°`,
                `Check: A₂ + B = ${formatDecimal(a2 + B, 2)}° < 180°, so both answers are valid.`,
              ],
            };
          }
          return {
            ok: true,
            answer: `A = ${formatDecimal(a1, 2)}°`,
            secondary: `One valid triangle (180° − ${formatDecimal(a1, 2)}° + ${formatDecimal(B)}° ≥ 180°).`,
            steps: [
              `sin A = (${formatDecimal(a)} × sin(${formatDecimal(B)}°)) / ${formatDecimal(b)} = ${formatDecimal(sinA, 4)}`,
              `Result: A = sin⁻¹(${formatDecimal(sinA, 4)}) = ${formatDecimal(a1, 2)}°`,
            ],
          };
        },
      },
    ],
  },
  {
    id: 'cosine-rule',
    name: 'Cosine rule',
    category: 'trigonometry',
    summary: 'Degrees (°). Find a missing side or angle from 3 sides.',
    latex: 'c^2 = a^2 + b^2 - 2ab\\cos C',
    keywords: ['cosine rule', 'law of cosines', 'triangle', 'degrees'],
    example: { targetId: 'side-c', values: { a: '5', b: '7', C: '60' } },
    targets: [
      {
        id: 'side-c',
        label: 'Side c',
        latex: 'c = \\sqrt{a^2 + b^2 - 2ab\\cos C}',
        fields: [
          { key: 'a', label: 'Side a', unit: 'units', placeholder: 'e.g. 5' },
          { key: 'b', label: 'Side b', unit: 'units', placeholder: 'e.g. 7' },
          { key: 'C', label: 'Included angle C', unit: '°', placeholder: 'e.g. 60' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const C = reqNum(v, 'C');
          if (a <= 0 || b <= 0) return { ok: false, error: 'Sides a and b must be greater than 0.' };
          if (C <= 0 || C >= 180) return { ok: false, error: 'Angle C must be between 0° and 180°.' };
          const cSq = a * a + b * b - 2 * a * b * Math.cos(degToRad(C));
          const ans = formatSqrtResult(cSq, 'units');
          return {
            ok: true,
            answer: `c = ${ans}`,
            steps: [
              'Formula: c² = a² + b² − 2ab cos(C°)',
              `Put values in: c² = ${formatDecimal(a)}² + ${formatDecimal(b)}² − 2(${formatDecimal(a)})(${formatDecimal(b)})cos(${formatDecimal(C)}°) = ${formatDecimal(cSq)}`,
              `Result: c = ${ans}`,
            ],
          };
        },
      },
      {
        id: 'angle-c',
        label: 'Angle C (°)',
        latex: 'C = \\cos^{-1}\\left(\\frac{a^2 + b^2 - c^2}{2ab}\\right)',
        fields: [
          { key: 'a', label: 'Side a', unit: 'units', placeholder: 'e.g. 5' },
          { key: 'b', label: 'Side b', unit: 'units', placeholder: 'e.g. 7' },
          { key: 'c', label: 'Side c (opposite C)', unit: 'units', placeholder: 'e.g. 8' },
        ],
        solve: (v) => {
          const a = reqNum(v, 'a');
          const b = reqNum(v, 'b');
          const c = reqNum(v, 'c');
          if (a <= 0 || b <= 0 || c <= 0) {
            return { ok: false, error: 'All three sides must be greater than 0.' };
          }
          if (a + b <= c + EPS || a + c <= b + EPS || b + c <= a + EPS) {
            return {
              ok: false,
              error: 'Impossible triangle: any two sides must add up to more than the third side.',
            };
          }
          const cosC = Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b)));
          const C = radToDeg(Math.acos(cosC));
          return {
            ok: true,
            answer: `C = ${formatDecimal(C, 2)}°`,
            steps: [
              'Formula: cos C = (a² + b² − c²) / (2ab)',
              `Put values in: cos C = (${formatDecimal(a * a + b * b - c * c)}) / (${formatDecimal(2 * a * b)}) = ${formatDecimal(cosC, 4)}`,
              `Result: C = ${formatDecimal(C, 2)}°`,
            ],
          };
        },
      },
    ],
  },
];
