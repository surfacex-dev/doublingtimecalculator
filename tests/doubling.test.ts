import { describe, it, expect } from 'vitest';

import {
  calculateDoubling,
  exactDoublingTime,
  periodicRate,
  effectiveAnnualRate,
  realRate,
  realDoublingTime,
  requiredRate,
  ruleOf,
  doublingsToReach,
  valueAfterDoublings,
  compoundAnnualGrowthRate,
  doublingTimeFromValues,
} from '~/lib/doubling';

const close = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;

describe('doubling math', () => {
  describe('exactDoublingTime', () => {
    it('matches ln(2)/ln(1+r) for discrete growth', () => {
      expect(exactDoublingTime(8, 'discrete')).toBeCloseTo(Math.log(2) / Math.log(1.08), 12);
      expect(exactDoublingTime(8, 'discrete')).toBeCloseTo(9.0065, 3);
    });

    it('matches ln(2)/r for continuous growth', () => {
      expect(exactDoublingTime(8, 'continuous')).toBeCloseTo(Math.log(2) / 0.08, 12);
    });
  });

  describe('calculateDoubling — units', () => {
    it('reports years for annual compounding (compounds = 1)', () => {
      const r = calculateDoubling({ rate: 8, model: 'discrete', compoundsPerPeriod: 1 });
      expect(r.exact).toBeCloseTo(9.0065, 4);
      expect(r.rule72).toBeCloseTo(9, 9);
    });

    it('reports years — not compounding periods — for monthly compounding', () => {
      // A nominal 8% APR credited monthly credits 8%/12 each month, so the
      // balance earns ~8.30% a year and doubles sooner than with annual
      // crediting. The result must still be expressed in YEARS.
      const monthly = calculateDoubling({ rate: 8, model: 'discrete', compoundsPerPeriod: 12 });
      const yearly = calculateDoubling({ rate: 8, model: 'discrete', compoundsPerPeriod: 1 });
      expect(monthly.exact).toBeLessThan(yearly.exact);
      expect(monthly.exact).toBeCloseTo(8.6932, 3);
      expect(monthly.exact).toBeGreaterThan(8);
      expect(monthly.exact).toBeLessThan(10);
    });

    it('converges on the continuous answer as crediting frequency rises', () => {
      const daily = calculateDoubling({ rate: 8, model: 'discrete', compoundsPerPeriod: 365 });
      const continuous = calculateDoubling({ rate: 8, model: 'continuous' });
      expect(daily.exact).toBeCloseTo(8.6654, 3);
      expect(daily.exact).toBeGreaterThan(continuous.exact);
      expect(daily.exact).toBeLessThan(9);
    });

    it('ignores the compounding frequency in continuous mode', () => {
      const withFreq = calculateDoubling({ rate: 8, model: 'continuous', compoundsPerPeriod: 12 });
      const without = calculateDoubling({ rate: 8, model: 'continuous' });
      expect(withFreq.exact).toBe(without.exact);
    });

    it('keeps the shortcut comparison in years too', () => {
      const r = calculateDoubling({ rate: 8, model: 'discrete', compoundsPerPeriod: 12 });
      expect(r.rule72).toBeCloseTo(9, 9);
      expect(r.rule70).toBeCloseTo(8.75, 9);
      expect(r.error72).toBeCloseTo(r.rule72 - r.exact, 12);
    });

    it('computes the inflation-adjusted time in years', () => {
      const r = calculateDoubling({ rate: 6, model: 'discrete', compoundsPerPeriod: 1, inflationRate: 3 });
      expect(r.realExact).toBeCloseTo(24.14, 1);
    });

    it('computes the inflation-adjusted time with monthly crediting in years', () => {
      const r = calculateDoubling({ rate: 6, model: 'discrete', compoundsPerPeriod: 12, inflationRate: 3 });
      // Deflating a monthly-credited nominal balance: the real doubling time
      // is ln(2) / (12·ln(1.005) − ln(1.03)). Applying the Fisher relation to
      // the nominal rate instead would give 23.83 — about 4% too long.
      expect(r.realExact).toBeCloseTo(22.88, 2);
    });

    it('leaves the annual-crediting result untouched', () => {
      const annual = calculateDoubling({ rate: 7, model: 'discrete', compoundsPerPeriod: 1, inflationRate: 3 });
      expect(annual.realExact).toBeCloseTo(18.19, 2);
    });

    it('returns no real result when inflation is omitted', () => {
      const r = calculateDoubling({ rate: 6, model: 'discrete' });
      expect(r.realExact).toBeNull();
    });
  });

  describe('periodicRate / effectiveAnnualRate', () => {
    it('splits a nominal annual rate across the credits', () => {
      expect(periodicRate(8, 1)).toBe(8);
      expect(periodicRate(8, 12)).toBeCloseTo(8 / 12, 12);
    });

    it('grows the effective yield as crediting gets more frequent', () => {
      const yearly = effectiveAnnualRate(8, 1);
      const monthly = effectiveAnnualRate(8, 12);
      const daily = effectiveAnnualRate(8, 365);
      expect(yearly).toBeCloseTo(8, 9);
      expect(monthly).toBeCloseTo(8.2995, 3);
      expect(daily).toBeGreaterThan(monthly);
      expect(daily).toBeLessThan(8.33);
    });
  });

  describe('ruleOf', () => {
    it('divides the constant by the rate', () => {
      expect(ruleOf(72, 8)).toBeCloseTo(9, 9);
      expect(ruleOf(70, 2)).toBeCloseTo(35, 9);
      expect(ruleOf(69.3, 8)).toBeCloseTo(8.6625, 6);
    });
  });

  describe('requiredRate', () => {
    it('inverts the exact doubling time', () => {
      // 2^(1/years) - 1 must be the rate that doubles in `years`
      expect(requiredRate(10, 'discrete')).toBeCloseTo(7.1773, 3);
      const years = 10;
      expect(Math.log(2) / Math.log(1 + requiredRate(years, 'discrete') / 100)).toBeCloseTo(years, 9);
    });

    it('matches the continuous inverse', () => {
      expect(requiredRate(10, 'continuous')).toBeCloseTo((Math.log(2) / 10) * 100, 9);
    });
  });

  describe('realDoublingTime', () => {
    it('matches the exact deflation of a monthly-credited balance', () => {
      // (1 + r/m)^(m·t) / (1 + i)^t = 2
      const r = 0.12;
      const i = 0.03;
      const m = 12;
      const expected = Math.log(2) / (m * Math.log(1 + r / m) - Math.log(1 + i));
      expect(realDoublingTime(12, 3, 'discrete', 12)).toBeCloseTo(expected, 9);
    });

    it('collapses to the Fisher form when interest is credited once a year', () => {
      const fisher = Math.log(2) / Math.log((1 + 0.07) / (1 + 0.03));
      expect(realDoublingTime(7, 3, 'discrete', 1)).toBeCloseTo(fisher, 9);
    });

    it('uses the continuous limit for continuous growth', () => {
      const expected = Math.log(2) / (0.08 - Math.log(1.03));
      expect(realDoublingTime(8, 3, 'continuous', 1)).toBeCloseTo(expected, 9);
    });

    it('returns Infinity when inflation cancels the return', () => {
      expect(realDoublingTime(3, 3, 'discrete', 1)).toBe(Infinity);
    });
  });

  describe('realRate (Fisher)', () => {
    it('is not simple subtraction', () => {
      expect(realRate(6, 3)).toBeCloseTo((1.06 / 1.03 - 1) * 100, 9);
      expect(realRate(6, 3)).toBeCloseTo(2.9126, 3);
      expect(realRate(6, 3)).not.toBeCloseTo(3, 6);
    });
  });

  describe('sequence helpers', () => {
    it('counts the doublings needed to reach a target', () => {
      expect(doublingsToReach(1, 1e9).whole).toBe(30);
      expect(doublingsToReach(3, 1e6).whole).toBe(19);
      expect(doublingsToReach(1, 1e9).exact).toBeCloseTo(29.8974, 3);
    });

    it('computes the value after n doublings', () => {
      expect(valueAfterDoublings(200, 5)).toBe(6400);
      expect(valueAfterDoublings(1, 30)).toBe(1073741824);
    });
  });

  describe('from-values math', () => {
    it('CAGR reduces to requiredRate when the target is a single doubling', () => {
      expect(compoundAnnualGrowthRate(100, 200, 10)).toBeCloseTo(
        requiredRate(10, 'discrete'),
        9,
      );
      expect(compoundAnnualGrowthRate(100, 200, 10)).toBeCloseTo(7.1773, 3);
    });

    it('CAGR handles a general multiple (100 → 400 in 20y = two doublings)', () => {
      expect(compoundAnnualGrowthRate(100, 400, 20)).toBeCloseTo(
        requiredRate(10, 'discrete'),
        9,
      );
    });

    it('doubling time from values is years divided by log2 of the multiple', () => {
      // 100 → 400 over 20 years = 2 doublings, so one doubling takes 10 years.
      expect(doublingTimeFromValues(100, 400, 20)).toBeCloseTo(10, 9);
    });

    it('guards invalid inputs', () => {
      expect(compoundAnnualGrowthRate(0, 100, 10)).toBeNaN();
      // No growth over the period → the value never doubles.
      expect(doublingTimeFromValues(100, 100, 10)).toBe(Infinity);
      expect(compoundAnnualGrowthRate(100, 100, 0)).toBeNaN();
    });
  });

  describe('regression: the Rule 70 / Rule 72 crossover', () => {
    it('sits at ~4.9%, where both shortcuts are equally far from the exact answer', () => {
      const gap = (r: number) => {
        const exact = exactDoublingTime(r, 'discrete');
        return Math.abs(ruleOf(70, r) - exact) - Math.abs(ruleOf(72, r) - exact);
      };
      // below the crossover Rule 70 is closer, above it Rule 72 is closer
      expect(gap(4)).toBeLessThan(0);
      expect(gap(5)).toBeGreaterThan(0);
      // 8% is where Rule 72 is sharpest, 2% is where Rule 70 is sharpest
      expect(close(Math.abs(ruleOf(72, 8) - exactDoublingTime(8, 'discrete')), 0.0068, 1e-3)).toBe(true);
      expect(close(Math.abs(ruleOf(70, 2) - exactDoublingTime(2, 'discrete')), 0.0034, 1e-3)).toBe(true);
    });
  });
});
