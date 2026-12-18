/**
 * Doubling time math — pure functions, no framework imports.
 *
 * Every page, component and the embed widget use this single module so numbers
 * can never disagree between pages (the #1 flaw of competing calculator sites).
 *
 * Conventions:
 *  - Percentage inputs use human units (8 means 8%), matching the UI.
 *  - Internal decimals use `r` (0.08).
 *  - Discrete compounding: T = ln(2) / ln(1 + r)
 *  - Continuous compounding: T = ln(2) / r
 *  - Shortcuts divide their constant by the percentage rate.
 */

export type CompoundingModel = 'discrete' | 'continuous';

export interface DoublingInput {
  /** Growth rate as a nominal ANNUAL percentage (8 = 8% per year). */
  rate: number;
  model?: CompoundingModel;
  /** Discrete mode only: compounding steps per year (1, 12, 365...). */
  compoundsPerPeriod?: number;
  /** Optional starting value used by the projection table. */
  principal?: number;
  /** Optional annual inflation % for the real-return comparison. */
  inflationRate?: number;
}

export interface DoublingResult {
  /** Exact doubling time, in YEARS. */
  exact: number;
  rule70: number;
  rule72: number;
  rule693: number;
  /** Rule 72 estimate minus exact, in years. */
  error72: number;
  /** Signed percentage error of Rule 72. */
  error72Percent: number;
  /** Exact time for capital to double in real (inflation-adjusted) terms, in years. */
  realExact: number | null;
  /** Average annual growth needed to double in `years`. */
  requiredRate: number | null;
}

export function toDecimal(percent: number): number {
  return percent / 100;
}

/** T = ln(2) / ln(1 + r) for discrete, ln(2) / r for continuous. */
export function exactDoublingTime(ratePercent: number, model: CompoundingModel = 'discrete'): number {
  const r = toDecimal(ratePercent);
  if (!Number.isFinite(r) || r <= 0) return Infinity;
  if (model === 'continuous') return Math.LN2 / r;
  return Math.LN2 / Math.log1p(r);
}

/** Rule of N: N / ratePercent. */
export function ruleOf(constant: number, ratePercent: number): number {
  if (!Number.isFinite(ratePercent) || ratePercent <= 0) return Infinity;
  return constant / ratePercent;
}

/** Reverse: constant annual rate (%) required to double in `years`. */
export function requiredRate(years: number, model: CompoundingModel = 'discrete'): number {
  if (!Number.isFinite(years) || years <= 0) return Infinity;
  if (model === 'continuous') return (Math.LN2 / years) * 100;
  return (Math.pow(2, 1 / years) - 1) * 100;
}

/** Fisher equation: real return % from nominal % and inflation %. */
export function realRate(nominalPercent: number, inflationPercent: number): number {
  const n = toDecimal(nominalPercent);
  const i = toDecimal(inflationPercent);
  return ((1 + n) / (1 + i) - 1) * 100;
}

/**
 * Nominal annual rate split across `compounds` credits per year.
 *
 * This is the APR convention: a nominal 8% APR credited monthly pays 8%/12
 * every month, so the balance earns (1 + 0.08/12)^12 − 1 ≈ 8.30% a year —
 * more than the 8% headline. Crediting more often therefore makes the money
 * double sooner, which is exactly what the compounding-frequency selector
 * should show.
 */
export function periodicRate(annualPercent: number, compoundsPerPeriod: number): number {
  const m = compoundsPerPeriod > 0 ? Math.floor(compoundsPerPeriod) : 1;
  return annualPercent / m;
}

/** Effective annual yield % for a nominal rate credited `compounds` times a year. */
export function effectiveAnnualRate(annualPercent: number, compoundsPerPeriod: number): number {
  const m = compoundsPerPeriod > 0 ? Math.floor(compoundsPerPeriod) : 1;
  if (m <= 1) return annualPercent;
  return (Math.pow(1 + toDecimal(annualPercent) / m, m) - 1) * 100;
}

/**
 * Real (inflation-adjusted) doubling time.
 *
 * A nominal APR balance credited `compounds` times a year grows by
 * (1 + r/m)^(m·t) over t years. Deflating it by an annually-compounded price
 * index gives the real balance (1 + r/m)^(m·t) / (1 + i)^t, so the real
 * doubling time is
 *
 *     t = ln(2) / (m·ln(1 + r/m) − ln(1 + i))
 *
 * Applying the Fisher relation to the NOMINAL rate first (the obvious thing
 * to do, and what this function used to do) is only exact when interest is
 * credited once a year. With monthly crediting it inflates the answer by
 * ~4% at 6% APR, because the nominal rate is an APR while the real rate
 * derived from it is not. The formula above is exact for every frequency.
 *
 * Continuous model: the limit as m → ∞, i.e. the nominal rate is already
 * continuously compounded while inflation compounds annually.
 */
export function realDoublingTime(
  nominalPercent: number,
  inflationPercent: number,
  model: CompoundingModel = 'discrete',
  compoundsPerPeriod = 1,
): number {
  const r = toDecimal(nominalPercent);
  const i = toDecimal(inflationPercent);
  const lnInflation = Math.log(1 + i);
  const growth =
    model === 'continuous'
      ? r - lnInflation
      : Math.max(1, Math.floor(compoundsPerPeriod)) * Math.log(1 + r / Math.max(1, Math.floor(compoundsPerPeriod))) - lnInflation;
  if (!Number.isFinite(growth) || growth <= 0) return Infinity;
  return Math.log(2) / growth;
}

/** Full comparison for one input set. */
export function calculateDoubling(input: DoublingInput): DoublingResult {
  const rate = Number.isFinite(input.rate) ? input.rate : 0;
  const model: CompoundingModel = input.model ?? 'discrete';
  const compounds = Math.max(1, Math.floor(input.compoundsPerPeriod ?? 1));
  const ratePerCredit = periodicRate(rate, compounds);

  // The rate input is a NOMINAL ANNUAL rate and every result on the page is
  // reported in YEARS, so the doubling time must be converted back into years
  // before it leaves this function.
  //   - discrete: solve in compounding periods, then divide by the credits/year
  //   - continuous: the annual rate is already continuous, so the frequency
  //     selector does not apply and ln(2)/r is the answer in years directly
  const exact =
    model === 'continuous'
      ? exactDoublingTime(rate, 'continuous')
      : exactDoublingTime(ratePerCredit, 'discrete') / compounds;

  const rule70 = ruleOf(70, rate);
  const rule72 = ruleOf(72, rate);
  const rule693 = ruleOf(69.3, rate);
  const error72 = rule72 - exact;
  const error72Percent = Number.isFinite(exact) && exact !== 0 ? (error72 / exact) * 100 : NaN;

  const realExact =
    input.inflationRate !== undefined && Number.isFinite(input.inflationRate)
      ? realDoublingTime(rate, input.inflationRate, model, compounds)
      : null;

  return {
    exact,
    rule70,
    rule72,
    rule693,
    error72,
    error72Percent,
    realExact,
    requiredRate: Number.isFinite(exact) ? requiredRate(exact, model) : null,
  };
}

/** Value at each doubling, starting from `principal`. */
export function projectionRows(principal: number, exactPeriods: number, count = 5) {
  const rows: Array<{ doubling: number; periods: number; value: number }> = [];
  if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(exactPeriods)) return rows;
  for (let i = 1; i <= count; i += 1) {
    rows.push({ doubling: i, periods: exactPeriods * i, value: principal * Math.pow(2, i) });
  }
  return rows;
}

/** Human-readable duration from a number of years. */
export function formatPeriods(years: number): string {
  if (!Number.isFinite(years)) return 'Never';
  if (years <= 0) return '—';
  if (years < 1 / 12) return `${(years * 365).toFixed(1)} days`;
  if (years < 1) return `${(years * 12).toFixed(1)} months`;
  return `${years.toFixed(2)} years`;
}

export interface AccuracyRow {
  rate: number;
  exact: number;
  rule70: number;
  rule72: number;
  rule693: number;
  error70: number;
  error72: number;
  error693: number;
}

/** Accuracy table rows for a rate range (default 1%–30%, discrete). */
export function accuracyRows(rates: number[] = Array.from({ length: 30 }, (_, i) => i + 1)): AccuracyRow[] {
  return rates.map((rate) => {
    const exact = exactDoublingTime(rate, 'discrete');
    const rule70 = ruleOf(70, rate);
    const rule72 = ruleOf(72, rate);
    const rule693 = ruleOf(69.3, rate);
    return {
      rate,
      exact,
      rule70,
      rule72,
      rule693,
      error70: rule70 - exact,
      error72: rule72 - exact,
      error693: rule693 - exact,
    };
  });
}

/* ------------------------------------------------------------------ *
 * Doubling-sequence mode
 *
 * Homework-style queries ("200 double 5 times", "1 to 1 billion") ask
 * for start × 2^n or the reverse, not for an interest rate. These pure
 * functions power the second mode of the shared calculator so both modes
 * use the same audited math module.
 * ------------------------------------------------------------------ */

export type TimeUnit = 'minutes' | 'hours' | 'days' | 'weeks' | 'years';

export const TIME_UNITS: TimeUnit[] = ['minutes', 'hours', 'days', 'weeks', 'years'];

/** One row of a doubling sequence: value after `step` doublings. */
export interface SequenceRow {
  step: number;
  value: number;
  /** Elapsed time when a per-doubling duration is known, else null. */
  elapsed: number | null;
}

/** Value after n doublings: start × 2^n (n clamped to 0–60). */
export function valueAfterDoublings(start: number, count: number): number {
  const s = Number.isFinite(start) ? start : 0;
  const n = Number.isFinite(count) ? Math.max(0, Math.min(60, Math.floor(count))) : 0;
  return s * Math.pow(2, n);
}

/** Exact and whole-number doublings needed to grow from start to target. */
export function doublingsToReach(start: number, target: number): { exact: number; whole: number } {
  if (!Number.isFinite(start) || !Number.isFinite(target) || start <= 0 || target <= 0) {
    return { exact: NaN, whole: NaN };
  }
  if (target <= start) return { exact: 0, whole: 0 };
  const exact = Math.log2(target / start);
  return { exact, whole: Math.ceil(exact) };
}

/**
 * Compound annual growth rate (%) that grows `start` into `target` over
 * `years` — the CAGR behind "from these two values, how fast did it grow?".
 *
 *   CAGR = (target / start)^(1 / years) - 1
 *
 * This is the general-multiples form of `requiredRate`: when target = 2×start
 * it reduces to requiredRate(years, 'discrete') exactly. Kept here so the
 * from-values tool shares one module with every other number on the site.
 */
export function compoundAnnualGrowthRate(start: number, target: number, years: number): number {
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(target) ||
    !Number.isFinite(years) ||
    start <= 0 ||
    target <= 0 ||
    years <= 0
  ) {
    return NaN;
  }
  return (Math.pow(target / start, 1 / years) - 1) * 100;
}

/**
 * Time (in years) for a value growing at the CAGR implied by
 * `start → target over years` to double. Equivalent to feeding that CAGR
 * into `exactDoublingTime`; provided as one call for the from-values tool.
 */
export function doublingTimeFromValues(start: number, target: number, years: number): number {
  const cagr = compoundAnnualGrowthRate(start, target, years);
  return Number.isFinite(cagr) ? exactDoublingTime(cagr, 'discrete') : Infinity;
}

/** Full doubling sequence from step 0 through step `count`. */
export function doublingSequence(
  start: number,
  count: number,
  timePerDoubling: number | null = null,
): SequenceRow[] {
  const rows: SequenceRow[] = [];
  const s = Number.isFinite(start) ? start : 0;
  const n = Number.isFinite(count) ? Math.max(0, Math.min(60, Math.floor(count))) : 0;
  const hasTime = timePerDoubling !== null && Number.isFinite(timePerDoubling) && timePerDoubling > 0;
  for (let step = 0; step <= n; step += 1) {
    rows.push({
      step,
      value: s * Math.pow(2, step),
      elapsed: hasTime ? step * (timePerDoubling as number) : null,
    });
  }
  return rows;
}

/** Exact, comma-grouped number for homework answers (e.g. 45,474.72). */
export function formatFull(value: number): string {
  if (!Number.isFinite(value)) return '∞';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
}

/** Short form for very large values (e.g. 1.07B) shown beside the exact value. */
export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return '∞';
  const abs = Math.abs(value);
  if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(2)}K`;
  return formatFull(value);
}
