/**
 * numeric-claims.ts
 *
 * Declarative numeric assertions for prose (body paragraphs, blockquotes,
 * code blocks and frontmatter FAQ answers) — the part of the corpus the
 * table audit in check-numbers.ts cannot see.
 *
 * Why declarative instead of regex-scanning every number in the corpus:
 *   Prose is full of numbers that are NOT calculations — years (2026),
 *   section numbers ("mistake 3"), rate inputs ("at 7%"), counts ("30
 *   articles"). Trying to infer which are computable produces false
 *   positives, and a gate that cries wolf gets disabled. So each auditable
 *   claim is registered explicitly with:
 *
 *     text   — the verbatim sentence containing the number(s)
 *     expect — the exact displayed token(s) that must appear in that text
 *
 * The engine re-derives every expected token from an INDEPENDENT formula
 * (deliberately not importing src/lib/doubling.ts — see check-numbers.ts)
 * and asserts BOTH that:
 *   1. the registered text still exists in the file, and
 *   2. every expected token still appears in that text.
 *
 * Drift on either side fails: editing the prose number without updating the
 * claim breaks (2); editing the claim without the prose breaks (1) or (2).
 * Unregistered numbers (years, headings, inputs) are never touched, so the
 * audit has zero false positives by construction.
 */

export interface NumericClaim {
  /** Short label used in failure output, e.g. "fee-drag:FAQ-1". */
  id: string;
  /** Corpus-relative MDX path, e.g. "en/scenarios/fee-drag.mdx". */
  file: string;
  /** Verbatim sentence/answer that contains the numbers (single line). */
  text: string;
  /** Exact displayed tokens that must appear in `text`, with their derivation. */
  expect: Expectation[];
}

export interface Expectation {
  /** Displayed token exactly as written in prose, e.g. "18.19 years". */
  token: string;
  /** Independent derivation of the value — asserted equal to `shown`. */
  derive: () => number | bigint;
  /** Human-readable formula, for error messages. */
  formula: string;
  /**
   * The displayed numeric value of `derive()` at the precision written in
   * prose. Defaults to the first number parsed out of `token` ("9.01 years"
   * -> "9.01"). Set explicitly for spelled-out numbers ("Twenty extra
   * months" -> "20", "four-month" -> "4").
   */
  shown?: string;
}

export interface ClaimIssue {
  id: string;
  file: string;
  kind: 'missing-text' | 'missing-number' | 'derivation-mismatch' | 'missing-file';
  detail: string;
}

/** First numeric token in a displayed value, e.g. "9.01 years" -> "9.01", "524,288" -> "524288". */
function parseShown(token: string): string | null {
  const cleaned = token.replace(/\u2212/g, '-').replace(/(\d),(?=\d{3}(?:[.,\s]|$))/g, '$1');
  const m = /(-?\d+(?:\.\d+)?)/.exec(cleaned);
  return m ? m[1] : null;
}

/** Display `value` at the same number of decimals the token shows. */
function formatAt(value: number | bigint, shown: string): string {
  if (typeof value === 'bigint') return value.toString();
  const decimals = shown.includes('.') ? shown.split('.')[1].length : 0;
  return Number.isFinite(value) ? value.toFixed(decimals) : 'Infinity';
}

const LN2 = Math.LN2;

/** Exact doubling time with annual discrete compounding. */
const exact = (rate: number): number => LN2 / Math.log(1 + rate / 100);
/** Exact doubling time with continuous compounding. */
const exactContinuous = (rate: number): number => LN2 / (rate / 100);
/** Rule of N shortcut. */
const rule = (constant: number, rate: number): number => constant / rate;
/** Fisher real rate (%). */
const fisher = (nominal: number, inflation: number): number => ((1 + nominal / 100) / (1 + inflation / 100) - 1) * 100;
/** Compound growth multiple after `years`. */
const growth = (rate: number, years: number): number => Math.pow(1 + rate / 100, years);
/** Effective annual yield (%) of a nominal rate credited monthly. */
const effective = (rate: number, compounds: number): number => (Math.pow(1 + rate / 100 / compounds, compounds) - 1) * 100;
/** Exact doubling YEARS of a nominal rate credited `compounds` times a year. */
const effectiveDoubling = (rate: number, compounds: number): number =>
  LN2 / (compounds * Math.log(1 + rate / 100 / compounds));
/** Geometric (compound) annual rate of two sequential returns. */
const geometric = (a: number, b: number): number => (Math.sqrt((1 + a / 100) * (1 + b / 100)) - 1) * 100;

const d = (n: number, places: number) => n.toFixed(places);

/**
 * Every registered auditable prose claim. Add a claim here whenever you
 * write a calculated number into body copy or an FAQ answer — the same way
 * a new table column must be added to check-numbers.ts.
 *
 * Tokens are matched verbatim, so display rounding (2dp vs 1dp) is part of
 * the contract: `d(exact(7), 2)` asserts the prose says "10.24 years".
 */
export const CLAIMS: NumericClaim[] = [
  // ---- fee-drag.mdx: the page whose numbers were wrong before the audit ----
  {
    id: 'fee-drag:faq-fee',
    file: 'en/scenarios/fee-drag.mdx',
    text: 'At a 7% gross return, a 1% fee extends doubling time from about 10.2 to 11.9 years — roughly 20 months.',
    expect: [
      { token: '10.2', derive: () => exact(7), formula: 'exact(7%)' },
      { token: '11.9 years', derive: () => exact(6), formula: 'exact(6%) = exact(7% − 1% fee)' },
      { token: '20 months', derive: () => (exact(6) - exact(7)) * 12, formula: '(exact(6%) − exact(7%)) × 12' },
    ],
  },
  {
    id: 'fee-drag:faq-growth',
    file: 'en/scenarios/fee-drag.mdx',
    text: 'Over a 30-year horizon it can mean the difference between roughly 5.7x and 7.6x growth.',
    expect: [
      { token: '5.7x', derive: () => growth(6, 30), formula: '1.06^30' },
      { token: '7.6x', derive: () => growth(7, 30), formula: '1.07^30' },
    ],
  },
  {
    id: 'fee-drag:advisory',
    file: 'en/scenarios/fee-drag.mdx',
    text: 'A 1% advisory fee on top of a 0.2% fund fee is a 1.2% total drag. At 7% gross that turns a 10.2-year doubling into a 12.3-year one — and over a 30-year horizon the growth multiple falls from about 7.6x to about 5.4x.',
    expect: [
      { token: '12.3-year', derive: () => exact(5.8), formula: 'exact(7% − 1.2%)' },
      { token: '5.4x', derive: () => growth(5.8, 30), formula: '1.058^30' },
    ],
  },
  {
    id: 'fee-drag:closing-gap',
    file: 'en/scenarios/fee-drag.mdx',
    text: "Notice how the penalty shrinks as the gross rate rises. A 1% fee costs 1.7 years per doubling at 7% but only about 0.5 years at 12%.",
    expect: [
      { token: '1.7 years', derive: () => exact(6) - exact(7), formula: 'exact(6%) − exact(7%)' },
      { token: '0.5 years', derive: () => exact(11) - exact(12), formula: 'exact(11%) − exact(12%)' },
    ],
  },
  {
    id: 'fee-drag:twenty-months',
    file: 'en/scenarios/fee-drag.mdx',
    text: '"Twenty extra months per doubling, forever" does not.',
    expect: [{ token: 'Twenty extra months', shown: '20', derive: () => (exact(6) - exact(7)) * 12, formula: '(exact(6%) − exact(7%)) × 12' }],
  },

  // ---- rule-of-72-accuracy.mdx: the FAQ numbers sit outside tables ----
  {
    id: 'accuracy:faq-8pct',
    file: 'en/guides/rule-of-72-accuracy.mdx',
    text: 'at 8% the shortcut gives 9.00 years against an exact 9.01 years, an error of about 0.1%.',
    expect: [
      { token: '9.00 years', derive: () => rule(72, 8), formula: '72 / 8' },
      { token: '9.01 years', derive: () => exact(8), formula: 'exact(8%)' },
      { token: '0.1%', derive: () => Math.abs((rule(72, 8) - exact(8)) / exact(8)) * 100, formula: '|rule − exact| / exact' },
    ],
  },
  {
    id: 'accuracy:faq-10pct',
    file: 'en/guides/rule-of-72-accuracy.mdx',
    text: 'Very close: 7.2 years versus an exact 7.27 years, an error of about one percent.',
    expect: [
      { token: '7.2 years', derive: () => rule(72, 10), formula: '72 / 10' },
      { token: '7.27 years', derive: () => exact(10), formula: 'exact(10%)' },
    ],
  },
  {
    id: 'accuracy:error-30pct',
    file: 'en/guides/rule-of-72-accuracy.mdx',
    text: 'At 30%, the shortcut is off by 0.24 years — about three months — on a doubling time of 2.64 years. That is a 9.2% error but only three months of real difference.',
    expect: [
      { token: '0.24 years', derive: () => exact(30) - rule(72, 30), formula: 'exact(30%) − 72/30' },
      { token: '2.64 years', derive: () => exact(30), formula: 'exact(30%)' },
      { token: '9.2%', derive: () => Math.abs((rule(72, 30) - exact(30)) / exact(30)) * 100, formula: '|rule − exact| / exact' },
    ],
  },
  {
    id: 'accuracy:error-2pct',
    file: 'en/guides/rule-of-72-accuracy.mdx',
    text: 'At 2%, the shortcut is off by a full year on a 35-year doubling time. That is a 2.8% error but twelve months of real difference.',
    expect: [
      { token: '35-year', derive: () => exact(2), formula: 'exact(2%)' },
      { token: '2.8%', derive: () => Math.abs(rule(72, 2) - exact(2)) / exact(2) * 100, formula: '|rule − exact| / exact' },
    ],
  },

  // ---- nominal-vs-real.mdx: Fisher numbers in FAQ + prose ----
  {
    id: 'real:faq-fisher',
    file: 'en/guides/nominal-vs-real-doubling.mdx',
    text: 'For 7% nominal and 3% inflation the real rate is 3.88%, giving a real doubling time of about 18.2 years.',
    expect: [
      { token: '3.88%', derive: () => fisher(7, 3), formula: '(1.07 / 1.03) − 1' },
      { token: '18.2 years', derive: () => LN2 / (Math.log(1.07) - Math.log(1.03)), formula: 'ln2 / (ln1.07 − ln1.03)' },
    ],
  },
  {
    id: 'real:eight-years-longer',
    file: 'en/guides/nominal-vs-real-doubling.mdx',
    text: 'The balance doubles in about ten years. Your buying power takes nearly **eight years longer**.',
    expect: [
      {
        token: 'eight years longer',
        shown: '8',
        derive: () => LN2 / (Math.log(1.07) - Math.log(1.03)) - exact(7),
        formula: 'real doubling − nominal doubling',
      },
    ],
  },
  {
    id: 'real:rounded-vs-exact',
    file: 'en/guides/nominal-vs-real-doubling.mdx',
    text: 'at 3.88% the doubling time is 18.19 years, at 4% it is 17.67 years — a difference of about six months per doubling, forever.',
    expect: [
      { token: '18.19 years', derive: () => LN2 / (Math.log(1.07) - Math.log(1.03)), formula: 'ln2 / (ln1.07 − ln1.03)' },
      { token: '17.67 years', derive: () => exact(4), formula: 'exact(4%)' },
      { token: 'six months', shown: '6', derive: () => (exact(3.88) - exact(4)) * 12, formula: '(exact(3.88%) − exact(4%)) × 12' },
    ],
  },
  {
    id: 'real:high-inflation',
    file: 'en/guides/nominal-vs-real-doubling.mdx',
    text: 'At 8% nominal and 6% inflation the shortcut says 2% while the exact real rate is 1.89%, and the doubling times diverge by more than a year.',
    expect: [{ token: '1.89%', derive: () => fisher(8, 6), formula: '(1.08 / 1.06) − 1' }],
  },
  {
    id: 'real:rule72-real',
    file: 'en/guides/nominal-vs-real-doubling.mdx',
    text: 'And the Rule of 72 works too — feed it 3.88 and you get 18.6 years, close enough for a mental estimate.',
    expect: [{ token: '18.6 years', derive: () => rule(72, 3.88), formula: '72 / 3.88' }],
  },
  {
    id: 'real:halving-3pct',
    file: 'en/guides/nominal-vs-real-doubling.mdx',
    text: 'Cash held under a mattress loses half its buying power in 23.4 years at 3% inflation.',
    expect: [{ token: '23.4 years', derive: () => exact(3), formula: 'exact(3%) halving' }],
  },

  // ---- common-mistakes.mdx: worked examples outside tables ----
  {
    id: 'mistakes:geometric-rate',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: '(1.20 * 0.90)^(1/2) - 1 = 0.0392  →  3.92%',
    expect: [
      { token: '0.0392', derive: () => geometric(20, -10) / 100, formula: '√((1.20)(0.90)) − 1' },
      { token: '3.92%', derive: () => geometric(20, -10), formula: '(√((1.20)(0.90)) − 1) × 100' },
    ],
  },
  {
    id: 'mistakes:average-gap',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: 'Using 5% gives 14.2 years; using the correct 3.92% gives 18.0 years. A 3.8-year error from a rounding-level difference in how you averaged.',
    expect: [
      { token: '14.2 years', derive: () => exact(5), formula: 'exact(5%)' },
      { token: '18.0 years', derive: () => exact(3.92), formula: 'exact(3.92%)' },
      { token: '3.8-year', derive: () => exact(3.92) - exact(5), formula: 'exact(3.92%) − exact(5%)' },
    ],
  },
  {
    id: 'mistakes:monthly-rate-unit',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: '**The error:** a 6% monthly rate treated as annual. Correct answer: about 11.9 months to double. Wrong answer: about 12 years — when the true time is under one year. Or the reverse: a 6% annual rate treated as monthly gives 12 months instead of 11.9 years.',
    expect: [
      { token: '11.9 months', derive: () => exact(6), formula: 'exact(6% per month) in months' },
      { token: '12 years', derive: () => rule(72, 6), formula: '72 / 6 (Rule of 72, wrong unit)' },
      { token: '11.9 years', derive: () => exact(6), formula: 'exact(6% annual) in years' },
    ],
  },
  {
    id: 'mistakes:monthly-effective',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: 'The effective annual rate is `(1 + 0.06/12)^12 - 1 ≈ 6.17%`.',
    expect: [{ token: '6.17%', derive: () => effective(6, 12), formula: '(1 + 0.06/12)^12 − 1' }],
  },
  {
    id: 'mistakes:monthly-doubling-times',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: 'The difference sounds trivial. The doubling times are not: 11.90 years using the nominal rate, 11.58 years using the effective rate. Four months.',
    expect: [
      { token: '11.90 years', derive: () => exact(6), formula: 'exact(6% annual)' },
      { token: '11.58 years', derive: () => effectiveDoubling(6, 12), formula: 'ln2 / (12·ln(1 + 0.06/12))' },
      { token: 'Four months', shown: '4', derive: () => (exact(6) - effectiveDoubling(6, 12)) * 12, formula: '(11.90 − 11.58) × 12 ≈ 4' },
    ],
  },
  {
    id: 'mistakes:discrete-continuous-gap',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: 'At 20% the discrete answer is 3.80 years and the continuous answer is 3.47 years — a four-month gap.',
    expect: [
      { token: '3.80 years', derive: () => exact(20), formula: 'exact(20%) discrete' },
      { token: '3.47 years', derive: () => exactContinuous(20), formula: 'ln2 / 0.20 continuous' },
      { token: 'four-month', shown: '4', derive: () => (exact(20) - exactContinuous(20)) * 12, formula: '(3.80 − 3.47) × 12 ≈ 4' },
    ],
  },
  {
    id: 'mistakes:fee-faq',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: 'A fee reduces the rate that actually compounds, so a 1% fee on a 7% return extends the doubling time from about 10.2 to 11.9 years.',
    expect: [
      { token: '10.2', derive: () => exact(7), formula: 'exact(7%)' },
      { token: '11.9 years', derive: () => exact(6), formula: 'exact(6%)' },
    ],
  },
  {
    id: 'mistakes:fees-and-inflation',
    file: 'en/guides/common-doubling-time-mistakes.mdx',
    text: 'A 7% investment with a 1% fee compounds at 6%, doubling in 11.9 years instead of 10.2. And a 7% return with 3% inflation is a 3.88% real return, doubling purchasing power in 18.2 years.',
    expect: [
      { token: '11.9 years', derive: () => exact(6), formula: 'exact(6%)' },
      { token: '10.2', derive: () => exact(7), formula: 'exact(7%)' },
      { token: '3.88%', derive: () => fisher(7, 3), formula: '(1.07 / 1.03) − 1' },
      { token: '18.2 years', derive: () => LN2 / (Math.log(1.07) - Math.log(1.03)), formula: 'ln2 / (ln1.07 − ln1.03)' },
    ],
  },

  // ---- doubling-sequence.mdx: exact powers of two in FAQ + prose ----
  {
    id: 'sequence:faq-1-60',
    file: 'en/tools/doubling-sequence.mdx',
    text: '"answer": "1 × 2⁶⁰ = 1,152,921,504,606,846,976 — about 1.15 quintillion. The step-by-step table shows every intermediate power of two."',
    expect: [
      { token: '1,152,921,504,606,846,976', derive: () => 1n << 60n, formula: '2^60 (BigInt)' },
      { token: '1.15 quintillion', derive: () => Number(1n << 60n) / 1e18, formula: '2^60 / 10^18' },
    ],
  },
  {
    id: 'sequence:faq-1-million',
    file: 'en/tools/doubling-sequence.mdx',
    text: '"answer": "20. log₂(1,000,000) ≈ 19.93, so 19 doublings only reach 524,288 and the 20th reaches 1,048,576 — the first value above a million."',
    expect: [
      { token: '19.93', derive: () => Math.log2(1e6), formula: 'log2(1,000,000)' },
      { token: '524,288', derive: () => 1n << 19n, formula: '2^19' },
      { token: '1,048,576', derive: () => 1n << 20n, formula: '2^20' },
    ],
  },
  {
    id: 'sequence:faq-weekly',
    file: 'en/tools/doubling-sequence.mdx',
    text: '"answer": "Set time per doubling to 1 and choose weeks. Ten doublings then take 10 weeks (70 days) and multiply the start value by 1,024."',
    expect: [
      { token: '70 days', derive: () => 10 * 7, formula: '10 × 7' },
      { token: '1,024', derive: () => 1n << 10n, formula: '2^10' },
    ],
  },
  {
    id: 'sequence:examples',
    file: 'en/tools/doubling-sequence.mdx',
    text: '- **1,000 doubled 30 times:** `1,000 × 2³⁰ = 1,073,741,824,000`.',
    expect: [{ token: '1,073,741,824,000', derive: () => 1000n * (1n << 30n), formula: '1000 × 2^30' }],
  },
  {
    id: 'sequence:15-five',
    file: 'en/tools/doubling-sequence.mdx',
    text: '- **15 doubled 5 times:** `15 × 32 = 480`.',
    expect: [{ token: '480', derive: () => 15 * 32, formula: '15 × 2^5' }],
  },

  // ---- doubling-time-for-students.mdx + rule-of-114.mdx (P1 query coverage) ----
  {
    id: 'students:ap-hugo-definition',
    file: 'en/guides/doubling-time-for-students.mdx',
    text: '"answer": "Doubling time is the number of years it takes a population (or price level) to double at a constant percent growth rate. The AP Human Geography doubling time definition is usually paired with the Rule of 70: t ≈ 70 ÷ growth rate as a percentage. At 4% inflation, prices double in about 18 years."',
    expect: [{ token: '18 years', derive: () => exact(4), formula: 'exact(4%) rounded to whole years' }],
  },
  {
    id: 'students:ap-hugo-formula',
    file: 'en/guides/doubling-time-for-students.mdx',
    text: '"answer": "The doubling time equation is t = ln(2) / ln(1 + r) with r as a decimal, or the exam-friendly shortcut t ≈ 70 / r%. At 4% annual growth, 70 / 4 = 17.5 years, and the exact answer is 17.67 years — both round to 18 years."',
    expect: [
      { token: '17.5 years', derive: () => rule(70, 4), formula: '70 / 4' },
      { token: '17.67 years', derive: () => exact(4), formula: 'exact(4%)' },
    ],
  },
  {
    id: 'students:ap-hugo-inflation',
    file: 'en/guides/doubling-time-for-students.mdx',
    text: 'Use the Rule of 70: `70 / 4 = 17.5` years. The exact discrete answer is `ln(2) / ln(1.04) = 17.67` years.',
    expect: [
      { token: '17.5', derive: () => rule(70, 4), formula: '70 / 4' },
      { token: '17.67', derive: () => exact(4), formula: 'exact(4%)' },
    ],
  },
  {
    id: 'rule114:faq-8pct',
    file: 'en/rules/rule-of-114.mdx',
    text: '"answer": "No. The scaled constant is 114.1, and discrete compounding pushes the true answer a little longer still. At 8% the shortcut gives 14.25 years against an exact 14.27."',
    expect: [
      { token: '14.25 years', derive: () => rule(114, 8), formula: '114 / 8' },
      { token: '14.27', derive: () => Math.log(3) / Math.log(1.08), formula: 'ln(3) / ln(1.08)' },
    ],
  },
];

/**
 * Audit prose claims against in-memory file contents.
 *
 * @param contents Map of corpus-relative path -> file text
 * @param claims   Claims to verify (defaults to the full registry)
 */
export function auditClaims(
  contents: Map<string, string>,
  claims: NumericClaim[] = CLAIMS,
): { issues: ClaimIssue[]; checked: number } {
  const issues: ClaimIssue[] = [];
  let checked = 0;

  for (const claim of claims) {
    const src = contents.get(claim.file);
    if (src === undefined) {
      issues.push({ id: claim.id, file: claim.file, kind: 'missing-file', detail: 'file not found in corpus' });
      continue;
    }
    if (!src.includes(claim.text)) {
      issues.push({
        id: claim.id,
        file: claim.file,
        kind: 'missing-text',
        detail: `registered sentence no longer present: "${claim.text.slice(0, 72)}..."`,
      });
      continue;
    }
    for (const exp of claim.expect) {
      checked++;
      if (!claim.text.includes(exp.token)) {
        issues.push({
          id: claim.id,
          file: claim.file,
          kind: 'missing-number',
          detail: `expected token "${exp.token}" not in registered text (derived ${d(Number(exp.derive()), 4)} via ${exp.formula})`,
        });
        continue;
      }
      // The token is present in the prose — now assert its VALUE equals the
      // independent derivation at the displayed precision. This catches a
      // wrong number being registered AND written consistently on both sides.
      const shown = exp.shown ?? parseShown(exp.token);
      if (shown === null) {
        issues.push({
          id: claim.id,
          file: claim.file,
          kind: 'derivation-mismatch',
          detail: `token "${exp.token}" has no numeric value and no explicit "shown" — cannot verify`,
        });
        continue;
      }
      const formatted = formatAt(exp.derive(), shown);
      if (formatted !== shown) {
        issues.push({
          id: claim.id,
          file: claim.file,
          kind: 'derivation-mismatch',
          detail: `token "${exp.token}" shows ${shown} but ${exp.formula} derives ${formatted}`,
        });
      }
    }
  }

  return { issues, checked };
}

/** Format a derived value to the displayed precision, for diagnosis output. */
export function displayed(value: number, token: string): string {
  const decimalMatch = /\.(\d+)/.exec(token);
  return d(value, decimalMatch ? decimalMatch[1].length : 0);
}
