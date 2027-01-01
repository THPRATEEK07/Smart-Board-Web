/**
 * Pure formatting and exact-value helpers for the SKETORA Equation solver.
 * Never uses eval() or new Function().
 */

export const EPS = 1e-9;

export function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcmInt(a: number, b: number): number {
  const x = Math.abs(Math.round(a));
  const y = Math.abs(Math.round(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcdInt(x, y)) * y;
}

export function simplifyFraction(num: number, den: number): { num: number; den: number } {
  if (den === 0) return { num: 0, den: 1 };
  const sign = den < 0 ? -1 : 1;
  const n = Math.round(num) * sign;
  const d = Math.round(den) * sign;
  const g = gcdInt(n, d) || 1;
  return { num: n / g, den: d / g };
}

export function formatDecimal(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value) < 1e-10) return '0';
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(value * factor) / factor;
  if (Math.abs(rounded) < 1e-10) return '0';
  if (Math.abs(rounded - Math.round(rounded)) < 1e-10) {
    return String(Math.round(rounded));
  }
  return String(Number(rounded.toFixed(maxDecimals)));
}

/**
 * Rational approximation using continued fractions.
 * Returns { num, den } when `value` matches a simple fraction with `den <= maxDen`.
 */
export function approximateFraction(
  value: number,
  maxDen = 100,
  tolerance = 1e-7,
): { num: number; den: number } | null {
  if (!Number.isFinite(value)) return null;
  if (Math.abs(value - Math.round(value)) < tolerance) {
    return { num: Math.round(value), den: 1 };
  }
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  let h1 = 1;
  let h2 = 0;
  let k1 = 0;
  let k2 = 1;
  let b = x;
  for (let i = 0; i < 20; i += 1) {
    const a = Math.floor(b);
    const auxH = a * h1 + h2;
    const auxK = a * k1 + k2;
    if (auxK > maxDen) break;
    h2 = h1;
    h1 = auxH;
    k2 = k1;
    k1 = auxK;
    if (Math.abs(x - h1 / k1) <= tolerance) {
      return { num: sign * h1, den: k1 };
    }
    const rem = b - a;
    if (Math.abs(rem) < tolerance) break;
    b = 1 / rem;
  }
  return null;
}

/**
 * Formats a value with an exact simple fraction when applicable, e.g. `3/4 (0.75)`.
 */
export function formatExactOrDecimal(value: number, unit = ''): string {
  const suffix = unit ? ` ${unit}` : '';
  if (!Number.isFinite(value)) return String(value);
  const dec = formatDecimal(value, 4);
  const frac = approximateFraction(value, 64);
  if (frac && frac.den > 1) {
    return `${frac.num}/${frac.den}${suffix} (≈ ${dec}${suffix})`;
  }
  return `${dec}${suffix}`;
}

/**
 * Simplifies √n into outside * √inside for positive integers n.
 */
export function simplifyIntegerSqrt(n: number): { outside: number; inside: number } {
  const rounded = Math.round(n);
  if (rounded <= 0) return { outside: 0, inside: 0 };
  let outside = 1;
  let inside = rounded;
  for (let f = 2; f * f <= inside; f += 1) {
    while (inside % (f * f) === 0) {
      outside *= f;
      inside /= f * f;
    }
  }
  return { outside, inside };
}

/**
 * Formats √radicand as a simplified radical plus decimal when helpful, e.g. `2√3 (≈ 3.4641)`.
 */
export function formatSqrtResult(radicand: number, unit = ''): string {
  const suffix = unit ? ` ${unit}` : '';
  if (radicand < -EPS) return 'Not a real number';
  const clamped = Math.max(0, radicand);
  const value = Math.sqrt(clamped);
  const dec = formatDecimal(value, 4);
  if (Math.abs(clamped - Math.round(clamped)) < 1e-8 && clamped >= 0 && clamped <= 1_000_000) {
    const { outside, inside } = simplifyIntegerSqrt(Math.round(clamped));
    if (inside === 0) return `0${suffix}`;
    if (inside === 1) return `${outside}${suffix}`;
    const exact = outside === 1 ? `√${inside}` : `${outside}√${inside}`;
    return `${exact}${suffix} (≈ ${dec}${suffix})`;
  }
  return `${dec}${suffix}`;
}

/**
 * Formats a value as a simple multiple of π when exact, e.g. `25π (≈ 78.5398)`.
 */
export function formatPiResult(value: number, unit = ''): string {
  const suffix = unit ? ` ${unit}` : '';
  const dec = formatDecimal(value, 4);
  const ratio = value / Math.PI;
  const frac = approximateFraction(ratio, 12, 1e-6);
  if (frac && Math.abs(frac.num) > 0) {
    if (frac.den === 1) {
      const coeff = frac.num === 1 ? '' : frac.num === -1 ? '-' : String(frac.num);
      return `${coeff}π${suffix} (≈ ${dec}${suffix})`;
    }
    return `(${frac.num}/${frac.den})π${suffix} (≈ ${dec}${suffix})`;
  }
  return `${dec}${suffix}`;
}

/**
 * Parses plain numbers, negative numbers, decimals, mixed numbers (`1 1/2`),
 * and simple fractions (`-3/4`). Never uses eval().
 */
export function parseNumberInput(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Mixed fraction e.g. "1 1/2" or "-2 3/4"
  const mixed = /^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(cleaned);
  if (mixed) {
    const whole = Number(mixed[1]);
    const num = Number(mixed[2]);
    const den = Number(mixed[3]);
    if (!Number.isFinite(whole) || !Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
      return null;
    }
    const sign = cleaned.startsWith('-') ? -1 : 1;
    return sign * (Math.abs(whole) + num / den);
  }

  // Simple fraction e.g. "-3/4" or "5/2"
  const frac = /^([+-]?\d+(?:\.\d+)?)\s*\/\s*([+-]?\d+(?:\.\d+)?)$/.exec(cleaned);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
    return num / den;
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseNumberList(raw: string): { ok: true; values: number[] } | { ok: false; error: string } {
  const parts = raw
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return { ok: false, error: 'Enter at least one number (separated by commas or spaces).' };
  }
  const values: number[] = [];
  for (const part of parts) {
    const parsed = parseNumberInput(part);
    if (parsed === null) {
      return { ok: false, error: `"${part}" is not a valid number or fraction.` };
    }
    values.push(parsed);
  }
  return { ok: true, values };
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function factorial(n: number): number {
  let result = 1;
  for (let i = 2; i <= n; i += 1) result *= i;
  return result;
}
