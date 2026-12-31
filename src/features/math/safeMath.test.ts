import { describe, expect, it } from 'vitest';
import { compileSafeFunction, evaluateSafeExpression, latexToReadableMath } from './safeMath';

describe('safeMath evaluator', () => {
  it('evaluates arithmetic, powers, and trig in DEG and RAD modes', () => {
    expect(evaluateSafeExpression('2 + 3 × 4', 'deg')).toEqual({
      ok: true,
      value: 14,
      formatted: '14',
    });
    const sin30 = evaluateSafeExpression('sin(30)', 'deg');
    expect(sin30.ok).toBe(true);
    if (sin30.ok) expect(sin30.value).toBeCloseTo(0.5, 6);

    const sinPi2 = evaluateSafeExpression('sin(pi / 2)', 'rad');
    expect(sinPi2.ok).toBe(true);
    if (sinPi2.ok) expect(sinPi2.value).toBeCloseTo(1, 6);
  });

  it('blocks unsafe keywords, code injection, and oversized inputs', () => {
    expect(evaluateSafeExpression('import("x")').ok).toBe(false);
    expect(evaluateSafeExpression('window.alert(1)').ok).toBe(false);
    expect(evaluateSafeExpression('evaluate("2+2")').ok).toBe(false);
    expect(evaluateSafeExpression('a; b').ok).toBe(false);
    expect(evaluateSafeExpression('1'.repeat(250)).ok).toBe(false);
    expect(compileSafeFunction('constructor.prototype').ok).toBe(false);
  });

  it('compiles safe plot functions cleanly', () => {
    const quad = compileSafeFunction('y = x^2 - 2', 'rad');
    expect(quad.ok).toBe(true);
    if (quad.ok) {
      expect(quad.fn(0)).toBeCloseTo(-2, 6);
      expect(quad.fn(3)).toBeCloseTo(7, 6);
    }
  });

  it('formats common LaTeX equations cleanly for board insertion', () => {
    expect(latexToReadableMath('a^2 + b^2 = c^2')).toContain('a²');
    expect(latexToReadableMath('\\frac{a+b}{c}')).toBe('(a+b) / (c)');
    expect(latexToReadableMath('\\sqrt{x+y}')).toBe('√(x+y)');
  });
});
