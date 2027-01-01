import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SLIDE_HEIGHT,
  DEFAULT_SLIDE_WIDTH,
} from '../../core/model';
import { measureTextElementBounds } from '../text/measureTextBounds';
import { formatSqrtResult, parseNumberInput } from './exactFormat';
import { ALL_FORMULAS, evaluateFormulaTarget } from './formulas';
import { formatFormulaWorkedText } from './formatWorkedSolution';

function solve(formulaId: string, targetId: string, values: Record<string, string>) {
  const formula = ALL_FORMULAS.find((f) => f.id === formulaId);
  if (!formula) throw new Error(`Missing formula: ${formulaId}`);
  const target = formula.targets.find((t) => t.id === targetId);
  if (!target) throw new Error(`Missing target ${formulaId}:${targetId}`);
  return evaluateFormulaTarget(target, values);
}

describe('Equation formula library', () => {
  it('every formula example solves cleanly without errors', () => {
    for (const formula of ALL_FORMULAS) {
      const target = formula.targets.find((t) => t.id === formula.example.targetId);
      expect(target, `${formula.id} example target`).toBeDefined();
      if (!target) continue;
      const res = evaluateFormulaTarget(target, formula.example.values);
      expect(res.ok, `${formula.id}: ${res.ok ? '' : res.error}`).toBe(true);
      if (res.ok) {
        expect(res.answer.length).toBeGreaterThan(0);
        expect(res.steps.length).toBeGreaterThan(0);
      }
    }
  });

  it('includes heading, formula, values, every step, and answer for every formula and fits inside the page', () => {
    for (const formula of ALL_FORMULAS) {
      const target = formula.targets.find((t) => t.id === formula.example.targetId);
      if (!target) continue;
      const res = evaluateFormulaTarget(target, formula.example.values);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      const worked = formatFormulaWorkedText(formula, target, formula.example.values, res);
      expect(worked).toContain(formula.name);
      expect(worked).toContain('Formula:');
      expect(worked).toContain('Values:');
      for (const field of target.fields) {
        const val = formula.example.values[field.key] ?? '';
        expect(worked, `${formula.id} missing value for ${field.key}`).toContain(val);
      }
      for (const step of res.steps) {
        expect(worked, `${formula.id} missing step: ${step}`).toContain(step);
      }
      if (res.secondary) {
        expect(worked).toContain(res.secondary);
      }
      expect(worked).toContain(`Answer: ${res.answer}`);

      const bounds = measureTextElementBounds(
        worked,
        32,
        DEFAULT_SLIDE_WIDTH,
        DEFAULT_SLIDE_HEIGHT,
        { fontFamily: 'atkinson' },
      );
      expect(bounds.height).toBeGreaterThan(bounds.fontSize * 3);
      expect(bounds.width).toBeLessThanOrEqual(DEFAULT_SLIDE_WIDTH - 120);
      expect(bounds.height).toBeLessThanOrEqual(DEFAULT_SLIDE_HEIGHT - 120);
    }
  });

  it('parses negative numbers, decimals, and simple/mixed fractions', () => {
    expect(parseNumberInput('-3/4')).toBeCloseTo(-0.75);
    expect(parseNumberInput('1 1/2')).toBeCloseTo(1.5);
    expect(parseNumberInput('2.25')).toBeCloseTo(2.25);
    expect(parseNumberInput('5/0')).toBeNull();
    expect(formatSqrtResult(12)).toContain('2√3');
  });

  it('solves all Algebra formulas and edge cases', () => {
    // Linear
    expect(solve('linear-equation', 'x', { a: '2', b: '3', c: '11' })).toMatchObject({ ok: true, answer: 'x = 4' });
    expect(solve('linear-equation', 'x', { a: '0', b: '3', c: '11' }).ok).toBe(false);
    expect(solve('linear-equation', 'a', { x: '4', b: '3', c: '11' })).toMatchObject({ ok: true, answer: 'a = 2' });
    expect(solve('linear-equation', 'b', { a: '2', x: '4', c: '11' })).toMatchObject({ ok: true, answer: 'b = 3' });
    expect(solve('linear-equation', 'c', { a: '2', x: '4', b: '3' })).toMatchObject({ ok: true, answer: 'c = 11' });

    // Quadratic: distinct real, repeated, complex, a = 0
    const qReal = solve('quadratic-equation', 'roots', { a: '1', b: '-5', c: '6' });
    expect(qReal.ok && qReal.answer).toContain('3');
    expect(qReal.ok && qReal.answer).toContain('2');

    const qRep = solve('quadratic-equation', 'roots', { a: '1', b: '-6', c: '9' });
    expect(qRep.ok && qRep.answer).toContain('repeated');
    expect(qRep.ok && qRep.answer).toContain('3');

    const qComp = solve('quadratic-equation', 'roots', { a: '1', b: '2', c: '5' });
    expect(qComp.ok && qComp.answer).toContain('-1 ± 2i');

    const qLin = solve('quadratic-equation', 'roots', { a: '0', b: '2', c: '-8' });
    expect(qLin.ok && qLin.answer).toContain('4');

    // Simultaneous
    const sim = solve('simultaneous-equations', 'xy', { a1: '2', b1: '1', c1: '7', a2: '1', b2: '-1', c2: '2' });
    expect(sim.ok && sim.answer).toContain('x = 3');
    expect(sim.ok && sim.answer).toContain('y = 1');
    expect(solve('simultaneous-equations', 'xy', { a1: '1', b1: '1', c1: '2', a2: '2', b2: '2', c2: '5' }).ok).toBe(false);

    // Percentage
    expect(solve('percentage', 'part', { percent: '25', whole: '80' })).toMatchObject({ ok: true, answer: '20' });
    expect(solve('percentage', 'percent', { part: '20', whole: '80' })).toMatchObject({ ok: true, answer: '25%' });
    expect(solve('percentage', 'whole', { part: '20', percent: '25' })).toMatchObject({ ok: true, answer: '80' });
    expect(solve('percentage', 'percent', { part: '5', whole: '0' }).ok).toBe(false);

    // Ratio
    expect(solve('ratio', 'share', { total: '120', a: '2', b: '3' })).toMatchObject({ ok: true, answer: '48 and 72' });
    expect(solve('ratio', 'proportion', { a: '2', b: '5', c: '6' })).toMatchObject({ ok: true, answer: 'x = 15' });
    expect(solve('ratio', 'simplify', { a: '12', b: '18' })).toMatchObject({ ok: true, answer: '2 : 3' });

    // Indices
    expect(solve('laws-of-indices', 'multiply', { a: '2', m: '3', n: '4' })).toMatchObject({ ok: true, answer: '2^7 = 128' });
    expect(solve('laws-of-indices', 'divide', { a: '2', m: '5', n: '2' })).toMatchObject({ ok: true, answer: '2^3 = 8' });
    expect(solve('laws-of-indices', 'power', { a: '2', m: '3', n: '2' })).toMatchObject({ ok: true, answer: '2^6 = 64' });

    // Logarithm
    expect(solve('logarithm', 'y', { b: '2', x: '8' })).toMatchObject({ ok: true, answer: 'y = 3' });
    expect(solve('logarithm', 'x', { b: '2', y: '3' })).toMatchObject({ ok: true, answer: 'x = 8' });
    expect(solve('logarithm', 'b', { x: '8', y: '3' })).toMatchObject({ ok: true, answer: 'b = 2' });
    expect(solve('logarithm', 'y', { b: '1', x: '8' }).ok).toBe(false);
    expect(solve('logarithm', 'y', { b: '2', x: '-4' }).ok).toBe(false);
  });

  it('solves all Sequence and Coordinate Geometry formulas', () => {
    expect(solve('arithmetic-nth', 'an', { a: '3', d: '4', n: '10' })).toMatchObject({ ok: true, answer: 'a_10 = 39' });
    expect(solve('arithmetic-nth', 'a', { an: '39', d: '4', n: '10' })).toMatchObject({ ok: true, answer: 'a = 3' });
    expect(solve('arithmetic-nth', 'd', { a: '3', an: '39', n: '10' })).toMatchObject({ ok: true, answer: 'd = 4' });
    expect(solve('arithmetic-nth', 'n', { a: '3', an: '39', d: '4' })).toMatchObject({ ok: true, answer: 'n = 10' });

    expect(solve('arithmetic-sum', 'sn', { a: '2', d: '3', n: '10' })).toMatchObject({ ok: true, answer: 'S_10 = 155' });
    expect(solve('arithmetic-sum', 'a', { sn: '155', d: '3', n: '10' })).toMatchObject({ ok: true, answer: 'a = 2' });

    expect(solve('geometric-nth', 'an', { a: '2', r: '3', n: '5' })).toMatchObject({ ok: true, answer: 'a_5 = 162' });
    expect(solve('geometric-nth', 'a', { an: '162', r: '3', n: '5' })).toMatchObject({ ok: true, answer: 'a = 2' });
    expect(solve('geometric-sum', 'sn', { a: '2', r: '3', n: '4' })).toMatchObject({ ok: true, answer: 'S_4 = 80' });
    expect(solve('geometric-sum', 'sn', { a: '5', r: '1', n: '4' })).toMatchObject({ ok: true, answer: 'S_4 = 20' });

    expect(solve('npr-ncr', 'npr', { n: '6', r: '2' })).toMatchObject({ ok: true, answer: '6P2 = 30' });
    expect(solve('npr-ncr', 'ncr', { n: '6', r: '2' })).toMatchObject({ ok: true, answer: '6C2 = 15' });
    expect(solve('npr-ncr', 'ncr', { n: '3', r: '5' }).ok).toBe(false);

    expect(solve('coord-distance', 'd', { x1: '0', y1: '0', x2: '2', y2: '2' })).toMatchObject({
      ok: true,
      answer: expect.stringContaining('2√2'),
    });
    expect(solve('coord-midpoint', 'm', { x1: '2', y1: '3', x2: '6', y2: '9' })).toMatchObject({
      ok: true,
      answer: 'M = (4, 6)',
    });
    expect(solve('coord-slope', 'm', { x1: '1', y1: '2', x2: '5', y2: '10' })).toMatchObject({
      ok: true,
      answer: 'm = 2',
    });
    expect(solve('coord-slope', 'm', { x1: '3', y1: '2', x2: '3', y2: '8' }).ok).toBe(false);
    expect(solve('line-equation', 'two-points', { x1: '0', y1: '2', x2: '2', y2: '8' })).toMatchObject({
      ok: true,
      answer: 'y = 3x + 2',
    });
    expect(solve('line-equation', 'slope-point', { m: '3', x1: '2', y1: '8' })).toMatchObject({
      ok: true,
      answer: 'y = 3x + 2',
    });
  });

  it('solves all Geometry formulas and rejects negative lengths & impossible triangles', () => {
    expect(solve('rectangle', 'area', { l: '8', w: '5' }).ok && 'ok').toBe('ok');
    expect(solve('rectangle', 'area', { l: '-2', w: '5' }).ok).toBe(false);
    expect(solve('rectangle', 'perimeter', { l: '8', w: '5' })).toMatchObject({ ok: true, answer: '26 units' });
    expect(solve('rectangle', 'length-from-area', { a: '40', w: '5' })).toMatchObject({ ok: true, answer: '8 units' });

    expect(solve('square', 'area', { s: '6' })).toMatchObject({ ok: true, answer: '36 sq units' });
    expect(solve('square', 'perimeter', { s: '6' })).toMatchObject({ ok: true, answer: '24 units' });
    expect(solve('square', 'side-from-area', { a: '36' })).toMatchObject({ ok: true, answer: '6 units' });

    expect(solve('triangle-area', 'area', { b: '10', h: '6' })).toMatchObject({ ok: true, answer: '30 sq units' });
    expect(solve('triangle-area', 'base', { a: '30', h: '6' })).toMatchObject({ ok: true, answer: '10 units' });
    expect(solve('triangle-area', 'height', { a: '30', b: '10' })).toMatchObject({ ok: true, answer: '6 units' });

    expect(solve('parallelogram-trapezium', 'parallelogram-area', { b: '8', h: '5' })).toMatchObject({ ok: true, answer: '40 sq units' });
    expect(solve('parallelogram-trapezium', 'trapezium-area', { a: '6', b: '10', h: '4' })).toMatchObject({ ok: true, answer: '32 sq units' });

    const cArea = solve('circle', 'area', { r: '5' });
    expect(cArea.ok && cArea.answer).toContain('25π');
    const cCirc = solve('circle', 'circumference', { r: '5' });
    expect(cCirc.ok && cCirc.answer).toContain('10π');
    const rFromA = solve('circle', 'radius-from-area', { a: String(Math.PI * 25) });
    expect(rFromA.ok && rFromA.answer).toContain('5 units');
    const rFromC = solve('circle', 'radius-from-circumference', { c: String(Math.PI * 10) });
    expect(rFromC.ok && rFromC.answer).toContain('5 units');

    expect(solve('heron', 'area', { a: '3', b: '4', c: '5' })).toMatchObject({ ok: true, answer: '6 sq units' });
    expect(solve('heron', 'area', { a: '1', b: '2', c: '10' }).ok).toBe(false);

    expect(solve('cube', 'volume', { s: '4' })).toMatchObject({ ok: true, answer: '64 cubic units' });
    expect(solve('cube', 'surface-area', { s: '4' })).toMatchObject({ ok: true, answer: '96 sq units' });
    expect(solve('cube', 'side-from-volume', { v: '64' })).toMatchObject({ ok: true, answer: '4 units' });

    expect(solve('cuboid', 'volume', { l: '5', w: '4', h: '3' })).toMatchObject({ ok: true, answer: '60 cubic units' });
    expect(solve('cuboid', 'surface-area', { l: '5', w: '4', h: '3' })).toMatchObject({ ok: true, answer: '94 sq units' });

    expect(solve('cylinder', 'volume', { r: '3', h: '7' }).ok).toBe(true);
    expect(solve('cylinder', 'surface-area', { r: '3', h: '7' }).ok).toBe(true);
    expect(solve('cylinder', 'curved-area', { r: '3', h: '7' }).ok).toBe(true);

    expect(solve('cone', 'volume', { r: '3', h: '4' }).ok).toBe(true);
    expect(solve('cone', 'surface-area', { r: '3', h: '4' }).ok).toBe(true);
    expect(solve('cone', 'slant-height', { r: '3', h: '4' })).toMatchObject({ ok: true, answer: '5 units' });

    expect(solve('sphere', 'volume', { r: '3' }).ok).toBe(true);
    expect(solve('sphere', 'surface-area', { r: '3' }).ok).toBe(true);
    const spR = solve('sphere', 'radius-from-area', { sa: String(4 * Math.PI * 9) });
    expect(spR.ok && spR.answer).toContain('3 units');

    expect(solve('pyramid', 'volume', { b: '6', h: '4' })).toMatchObject({ ok: true, answer: '48 cubic units' });
    expect(solve('pyramid', 'surface-area', { b: '6', h: '4' })).toMatchObject({ ok: true, answer: '96 sq units' });
  });

  it('solves Trigonometry incl. ambiguous sine rule SSA and impossible cases', () => {
    expect(solve('pythagoras', 'c', { a: '3', b: '4' })).toMatchObject({ ok: true, answer: 'c = 5 units' });
    expect(solve('pythagoras', 'a', { c: '5', b: '4' })).toMatchObject({ ok: true, answer: 'a = 3 units' });
    expect(solve('pythagoras', 'a', { c: '3', b: '5' }).ok).toBe(false);

    expect(solve('right-trig', 'opposite-sin', { theta: '30', h: '10' })).toMatchObject({ ok: true, answer: 'O = 5 units' });
    expect(solve('right-trig', 'adjacent-cos', { theta: '60', h: '10' })).toMatchObject({ ok: true, answer: 'A = 5 units' });
    expect(solve('right-trig', 'opposite-tan', { theta: '45', a: '7' })).toMatchObject({ ok: true, answer: 'O = 7 units' });
    expect(solve('right-trig', 'angle-sin', { o: '5', h: '10' })).toMatchObject({ ok: true, answer: 'θ = 30°' });
    expect(solve('right-trig', 'angle-cos', { a: '5', h: '10' })).toMatchObject({ ok: true, answer: 'θ = 60°' });
    expect(solve('right-trig', 'angle-tan', { o: '10', a: '10' })).toMatchObject({ ok: true, answer: 'θ = 45°' });

    // Sine rule ambiguous case: a = 7, b = 10, B = 30° -> A1 ≈ 20.49°, A2 ≈ 159.51°? Wait: sin A = 7*0.5/10 = 0.35 -> 20.49° & 159.51° (159.51+30 = 189.51 > 180 -> ONE triangle!)
    // Use true ambiguous SSA: a = 7, b = 10, B = 30° has a < b -> ONE. True ambiguous needs a > b AND a*sinB < b:
    // b = 7, a = 10, B = 30° -> sin A = 10*0.5/7 = 5/7 = 0.7143 -> A1 ≈ 45.58°, A2 ≈ 134.42° (134.42 + 30 = 164.42 < 180 -> BOTH valid!)
    const amb = solve('sine-rule', 'angle-a', { a: '10', b: '7', B: '30' });
    expect(amb.ok).toBe(true);
    if (amb.ok) {
      expect(amb.answer).toContain('45.58°');
      expect(amb.answer).toContain('134.42°');
      expect(amb.secondary).toContain('Ambiguous case');
    }

    // Impossible sine rule: sin A > 1
    expect(solve('sine-rule', 'angle-a', { a: '20', b: '7', B: '30' }).ok).toBe(false);
    // Right-triangle sine rule: a = 14, b = 7, B = 30° -> sin A = 1 -> 90°
    expect(solve('sine-rule', 'angle-a', { a: '14', b: '7', B: '30' })).toMatchObject({ ok: true, answer: 'A = 90°' });
    // Unique acute sine rule: a = 7, b = 10, B = 30°
    const unique = solve('sine-rule', 'angle-a', { a: '7', b: '10', B: '30' });
    expect(unique.ok && unique.answer).toBe('A = 20.49°');

    // Sine rule side
    expect(solve('sine-rule', 'side-a', { b: '10', A: '90', B: '30' })).toMatchObject({ ok: true, answer: 'a = 20 units' });

    // Cosine rule
    const cosC = solve('cosine-rule', 'side-c', { a: '3', b: '5', C: '120' });
    expect(cosC.ok && cosC.answer).toBe('c = 7 units');
    const angC = solve('cosine-rule', 'angle-c', { a: '3', b: '5', c: '7' });
    expect(angC.ok && angC.answer).toBe('C = 120°');
    expect(solve('cosine-rule', 'angle-c', { a: '1', b: '2', c: '10' }).ok).toBe(false);
  });

  it('solves Statistics, Numbers, Money & Science formulas', () => {
    expect(solve('statistics-basic', 'mean', { list: '4, 8, 6, 5, 2' })).toMatchObject({ ok: true, answer: 'Mean = 5' });
    expect(solve('statistics-basic', 'median', { list: '4, 8, 6, 5, 2' })).toMatchObject({ ok: true, answer: 'Median = 5' });
    expect(solve('statistics-basic', 'mode', { list: '4, 8, 4, 5, 2' }).ok && 'ok').toBe('ok');
    expect(solve('statistics-basic', 'range', { list: '4, 8, 6, 5, 2' })).toMatchObject({ ok: true, answer: 'Range = 6' });

    const popSd = solve('std-dev', 'population', { list: '2, 4, 4, 4, 5, 5, 7, 9' });
    expect(popSd.ok && popSd.answer).toBe('σ = 2');
    const samSd = solve('std-dev', 'sample', { list: '2, 4, 4, 4, 5, 5, 7, 9' });
    expect(samSd.ok && samSd.answer).toContain('2.1381');

    const prob = solve('probability', 'p', { fav: '3', total: '8' });
    expect(prob.ok && prob.answer).toContain('3/8');
    expect(solve('probability', 'p', { fav: '9', total: '8' }).ok).toBe(false);

    expect(solve('hcf-lcm', 'both', { list: '12, 18' })).toMatchObject({ ok: true, answer: 'HCF = 6, LCM = 36' });

    expect(solve('fractions', 'add', { a: '1', b: '2', c: '1', d: '3' }).ok && 'ok').toBe('ok');
    expect(solve('fractions', 'subtract', { a: '3', b: '4', c: '1', d: '4' })).toMatchObject({ ok: true, answer: '1/2 (≈ 0.5)' });
    expect(solve('fractions', 'multiply', { a: '2', b: '3', c: '3', d: '4' })).toMatchObject({ ok: true, answer: '1/2 (≈ 0.5)' });
    expect(solve('fractions', 'divide', { a: '1', b: '2', c: '1', d: '4' })).toMatchObject({ ok: true, answer: '2' });
    expect(solve('fractions', 'divide', { a: '1', b: '2', c: '0', d: '4' }).ok).toBe(false);

    expect(solve('simple-interest', 'interest', { p: '1000', r: '5', t: '2' })).toMatchObject({
      ok: true,
      answer: 'Interest = 100, Total = 1100',
    });
    expect(solve('simple-interest', 'principal', { i: '100', r: '5', t: '2' })).toMatchObject({
      ok: true,
      answer: 'P = 1000',
    });

    expect(solve('compound-interest', 'amount', { p: '1000', r: '10', t: '2' })).toMatchObject({
      ok: true,
      answer: 'Amount = 1210, CI = 210',
    });
    expect(solve('compound-interest', 'principal', { a: '1210', r: '10', t: '2' })).toMatchObject({
      ok: true,
      answer: 'P = 1000',
    });

    expect(solve('profit-loss', 'profit-or-loss', { cp: '200', sp: '250' })).toMatchObject({
      ok: true,
      answer: 'Profit = 50 (25%)',
    });
    expect(solve('profit-loss', 'sp-from-profit', { cp: '200', pct: '25' })).toMatchObject({
      ok: true,
      answer: 'SP = 250',
    });

    expect(solve('speed-distance-time', 'speed', { d: '120', t: '2' })).toMatchObject({
      ok: true,
      answer: 'Speed = 60 units/time',
    });
    expect(solve('speed-distance-time', 'distance', { s: '60', t: '2' })).toMatchObject({
      ok: true,
      answer: 'Distance = 120 units',
    });
    expect(solve('speed-distance-time', 'time', { d: '120', s: '60' })).toMatchObject({
      ok: true,
      answer: 'Time = 2 time units',
    });
  });
});
