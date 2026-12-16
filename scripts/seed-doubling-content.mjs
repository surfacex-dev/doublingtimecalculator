/**
 * One-shot seed script: writes the 20 Doubling Time pages as MDX.
 * Safe to re-run — existing files are skipped, never overwritten.
 */
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve('src/content/wiki/en');
const DATE = '2026-12-16';

const pages = [
  // ── tools (3) ──────────────────────────────────────────────────────────
  {
    category: 'tools',
    slug: 'doubling-time-calculator',
    title: 'Doubling Time Calculator: Exact Result + Rule of 72, 70 and 69.3',
    description: 'Free doubling time calculator. Enter a growth rate and compare the exact result with the Rule of 72, Rule of 70 and Rule of 69.3 — with the error shown.',
    summary: 'Enter a growth rate to see the exact doubling time next to the Rule of 72, 70 and 69.3 estimates. The tool supports discrete and continuous compounding, an optional inflation adjustment, and shows how far each shortcut drifts.',
    tags: ['calculator', 'doubling time', 'rule of 72'],
    body: `import DoublingCalculator from '~/components/calculator/DoublingCalculator.astro';

## What this calculator does

It answers one question: at this growth rate, how long until a value doubles? The result appears in three flavors at once — the exact logarithmic answer, the Rule of 70 estimate and the Rule of 72 estimate — so you can see the gap instead of trusting a shortcut blindly.

<DoublingCalculator id="home-calculator" defaultRate={8} showAccuracy={true} />

## How to read the result

The exact figure uses $\\ln(2)/\\ln(1+r)$ for discrete growth (or $\\ln(2)/r$ for continuous growth). Rule 72 is $72/r\\%$ and Rule 70 is $70/r\\%$. Their distance from the exact answer grows with the rate: below 10% the difference is tiny, above 15% it becomes material.

## Where this shows up

The same math describes an investment doubling, a city's population doubling, a blog's traffic doubling, or the halving of purchasing power under inflation. Only the unit changes — a monthly rate gives a doubling time in months.

## Frequently asked questions

<details><summary>Is the result exact?</summary><p>The first result is exact for a constant rate and the chosen compounding model. The Rule of 70/72/69.3 figures are mental approximations.</p></details>

<details><summary>Should I use nominal or real returns?</summary><p>Add an inflation rate to see purchasing-power doubling. For long-horizon planning the real number is usually the one that matters.</p></details>`,
    faq: [
      { question: 'Is the doubling time result exact?', answer: 'The headline figure is exact for a constant rate and the selected compounding model. The Rule of 70, 72 and 69.3 values are mental approximations shown for comparison.' },
      { question: 'Does the time unit matter?', answer: 'Yes. A monthly rate produces a doubling time in months; a daily rate produces days. The calculator keeps the result unit consistent with your input.' },
      { question: 'What is the difference between discrete and continuous compounding?', answer: 'Discrete compounding applies growth at set steps (yearly, monthly). Continuous compounding applies it at every instant. At low rates they are close; at high rates they diverge.' },
    ],
  },
  {
    category: 'tools',
    slug: 'required-rate',
    title: 'Required Rate of Return Calculator: Double in N Years',
    description: 'Reverse the doubling question: find the annual return needed to double your money in a target number of years, with continuous and discrete formulas.',
    summary: 'Need to double in ten years? This calculator reverses the doubling formula and gives the constant annual rate required. It covers both discrete and continuous compounding and shows the monthly equivalent.',
    tags: ['calculator', 'required rate', 'reverse calculation'],
    body: `## The reverse question

Doubling time asks "how long at this rate?" The required-rate calculator flips it: **what rate do I need to double in this many years?**

## The formula

For discrete annual compounding, solve $2 = (1+r)^t$ for $r$:

$$r = 2^{1/t} - 1$$

For continuous compounding the answer is simpler: $r = \\ln(2)/t$. For a 10-year target that is about 7.18% annually (discrete) or 6.93% (continuous).

## Worked examples

| Target | Discrete annual return | Continuous return |
| --- | --- | --- |
| 5 years | 14.87% | 13.86% |
| 10 years | 7.18% | 6.93% |
| 15 years | 4.73% | 4.62% |
| 20 years | 3.53% | 3.47% |

## Use it carefully

A required rate is a target, not a forecast. If your plan needs a 14.87% annual return to work, that is a signal the plan is fragile — not a reason to chase that return.`,
    faq: [
      { question: 'What return do I need to double in 10 years?', answer: 'About 7.18% per year with annual compounding, or 6.93% with continuous compounding. This is the origin of the Rule of 72: 72 / 10 = 7.2%.' },
      { question: 'How do I convert annual return to monthly?', answer: 'Divide the percentage by 12 for a rough figure, or use $(1+r)^{1/12}-1$ for the exact monthly-equivalent rate.' },
      { question: 'Is a high required rate a problem?', answer: 'Often yes. If your plan depends on an unusually high constant return, the plan is fragile. Consider extending the horizon or reducing the target.' },
    ],
  },
  {
    category: 'tools',
    slug: 'real-doubling',
    title: 'Real Doubling Time Calculator: After Inflation',
    description: 'Calculate how long it takes money to double in purchasing power, not just in nominal terms. Compare nominal and real doubling time side by side.',
    summary: 'Nominal gains can mislead. This tool adjusts your return for inflation and shows when your money actually doubles in buying power, alongside the nominal figure for comparison.',
    tags: ['calculator', 'inflation', 'real return'],
    body: `## Why nominal doubles are not enough

A balance that grows 6% a year while prices rise 3% a year is not doubling your purchasing power. The real return is roughly 3%, so the real doubling time is about 24 years — not 12.

## The correct formula

The exact real return is not nominal minus inflation; it is the Fisher relation:

$$1 + r_{real} = \\frac{1 + r_{nominal}}{1 + i}$$

At 6% nominal and 3% inflation, $r_{real} = 1.06/1.03 - 1 = 2.91\\%$, giving a real doubling time near 24.2 years.

## When to use this

- Long-horizon retirement planning
- Comparing cash, bonds and equities in today's money
- Evaluating whether a raise actually beats local inflation

## Caveat

Inflation rates are estimates and vary by basket and country. Treat the real result as a planning range, not a precise promise.`,
    faq: [
      { question: 'What is the difference between nominal and real doubling time?', answer: 'Nominal doubling time ignores inflation. Real doubling time measures when purchasing power doubles, using the inflation-adjusted return.' },
      { question: 'Can I just subtract inflation from the return?', answer: 'That is a rough approximation. The exact Fisher relation divides (1 + nominal) by (1 + inflation), which matters more when rates are high.' },
      { question: 'Does inflation halve money the same way growth doubles it?', answer: 'Not exactly — halving at 3% inflation takes about 23.5 years, while doubling at 3% takes about 23.45 years under discrete compounding. They are close for small rates.' },
    ],
  },

  // ── rules (5) ──────────────────────────────────────────────────────────
  {
    category: 'rules',
    slug: 'rule-of-72',
    title: 'Rule of 72 Calculator: Formula, Examples and Accuracy',
    description: 'Rule of 72 calculator: divide 72 by your annual rate to estimate doubling time. See the exact result, the error, and worked examples from 2% to 20%.',
    summary: 'The Rule of 72 estimates doubling time as 72 divided by the annual rate. At 8% money doubles in about 9 years. This page gives the formula, worked examples, and the exact error at every rate.',
    tags: ['rule of 72', 'calculator', 'finance'],
    body: `import DoublingCalculator from '~/components/calculator/DoublingCalculator.astro';

## What is the Rule of 72?

The Rule of 72 is a mental shortcut for estimating how long an investment takes to double at a constant annual rate. Divide 72 by the rate expressed as a percentage:

$$T \\approx \\frac{72}{r\\%}$$

At 8% the answer is $72/8 = 9$ years. The exact discrete answer is 9.01 years, so the shortcut is nearly perfect there.

<DoublingCalculator id="rule72-calculator" defaultRate={8} emphasize="rule72" showAccuracy={true} />

## Why 72?

The mathematically ideal constant is $100\\ln 2 \\approx 69.3$. But 72 has many small divisors — 2, 3, 4, 6, 8, 9, 12 — which makes mental division clean at common interest rates. It also sits slightly above 69.3, which happens to compensate for discrete compounding at rates near 8%.

## Examples

| Annual return | Rule of 72 | Exact (annual compounding) | Error |
| --- | --- | --- | --- |
| 2% | 36.0 years | 35.0 years | +1.0 |
| 4% | 18.0 years | 17.67 years | +0.33 |
| 6% | 12.0 years | 11.90 years | +0.10 |
| 8% | 9.0 years | 9.01 years | −0.01 |
| 10% | 7.2 years | 7.27 years | −0.07 |
| 15% | 4.8 years | 4.96 years | −0.16 |
| 20% | 3.6 years | 3.80 years | −0.20 |

## Where it breaks

Above roughly 15% the shortcut drifts noticeably. For precise work, use the exact formula in the calculator above.`,
    faq: [
      { question: 'What is the Rule of 72 formula?', answer: 'Doubling time in years is approximately 72 divided by the annual rate as a percentage. At 8%, 72 / 8 = 9 years.' },
      { question: 'Why is the Rule of 72 used instead of Rule of 70?', answer: '72 divides evenly by 2, 3, 4, 6, 8, 9 and 12, making mental math easier. It is also slightly more accurate near 8%, a common equity return assumption.' },
      { question: 'How accurate is the Rule of 72 at 10%?', answer: 'Very close: it gives 7.2 years versus an exact annual-compounding result of 7.27 years — an error under 1%.' },
    ],
  },
  {
    category: 'rules',
    slug: 'rule-of-70',
    title: 'Rule of 70 Calculator: Doubling Time for Low Growth',
    description: 'Rule of 70 calculator for population, inflation and low-growth scenarios. Compare 70/r with the exact doubling time and see when it beats Rule of 72.',
    summary: 'The Rule of 70 estimates doubling time as 70 divided by the percentage growth rate. It is the preferred shortcut for low rates — population, inflation and biology — where it sits closer to the exact answer.',
    tags: ['rule of 70', 'population', 'inflation'],
    body: `import DoublingCalculator from '~/components/calculator/DoublingCalculator.astro';

## What is the Rule of 70?

Divide 70 by the percentage growth rate to get an approximate doubling time:

$$T \\approx \\frac{70}{r\\%}$$

It is widely used in demography and macroeconomics because those growth rates are small. A country growing at 2% a year doubles its population in about 35 years.

<DoublingCalculator id="rule70-calculator" defaultRate={2} emphasize="exact" showAccuracy={true} />

## Why 70 instead of 72?

The exact constant for continuous growth is $100\\ln 2 = 69.3$. For very low rates, rounding to 70 is closer than rounding to 72. At 2%, Rule 70 gives 35.0 years against an exact 35.0; Rule 72 gives 36.0.

## Where Rule 70 wins

- Population growth (typically 0.5%–3%)
- Inflation and currency debasement
- Bacterial and cell cultures
- Any rate below roughly 4%

## Where it loses

At 8% and above, Rule 72 is closer to the exact discrete answer. For high rates, skip both shortcuts and use the logarithmic formula.`,
    faq: [
      { question: 'What is the Rule of 70?', answer: 'A shortcut that estimates doubling time by dividing 70 by the growth rate as a percentage. At 2% growth, doubling takes about 35 years.' },
      { question: 'Is Rule 70 or Rule 72 more accurate?', answer: 'Rule 70 is closer for low rates (about 1–4%); Rule 72 is closer around 6–10%. Both are approximations.' },
      { question: 'Is the Rule of 70 used for inflation?', answer: 'Yes. At 3.5% inflation, prices roughly double in 20 years (70 / 3.5), which is a common back-of-the-envelope check.' },
    ],
  },
  {
    category: 'rules',
    slug: 'rule-of-69-3',
    title: 'Rule of 69.3: The Most Accurate Doubling Shortcut',
    description: 'Rule of 69.3 comes from 100 × ln(2) and is the mathematically exact divisor for continuous compounding. See how it compares to Rule 70 and 72.',
    summary: 'The Rule of 69.3 uses 100 × ln(2), the exact constant for continuous compounding. It is the most theoretically precise shortcut, though 70 and 72 divide more easily in your head.',
    tags: ['rule of 69.3', 'continuous compounding', 'formula'],
    body: `## Where 69.3 comes from

For continuous compounding, doubling time is exactly $\\ln(2)/r$. Multiplying the natural log of 2 by 100 gives 69.3147…, so dividing 69.3 by a percentage rate is the exact shortcut:

$$T = \\frac{\\ln 2}{r} = \\frac{69.3}{r\\%}$$

## How it compares

| Rate | Rule 69.3 | Rule 70 | Rule 72 | Exact continuous |
| --- | --- | --- | --- | --- |
| 2% | 34.65 | 35.00 | 36.00 | 34.66 |
| 5% | 13.86 | 14.00 | 14.40 | 13.86 |
| 10% | 6.93 | 7.00 | 7.20 | 6.93 |

## Why nobody uses it in daily life

69.3 is awkward to divide mentally. Rule 70 is close enough at low rates and far easier. Rule 72 wins in finance because 72 divides cleanly by common rates and happens to correct for discrete compounding near 8%.

## When to use it

Use 69.3 when you want the exact continuous result without a calculator, or when documenting a model where continuous compounding is assumed.`,
    faq: [
      { question: 'Why is the constant 69.3?', answer: 'Because 100 × ln(2) = 69.3147. Dividing 69.3 by the percentage rate is the exact continuous-compounding doubling time.' },
      { question: 'Is Rule 69.3 better than Rule 72?', answer: 'It is more accurate for continuous compounding, but 72 is more practical for mental math and better for discrete annual compounding near 8%.' },
    ],
  },
  {
    category: 'rules',
    slug: 'rule-of-114',
    title: 'Rule of 114: How Fast Does Money Triple?',
    description: 'The Rule of 114 estimates how long it takes an investment to triple at a constant annual rate. Formula, examples and comparison with exact results.',
    summary: 'The Rule of 114 estimates tripling time by dividing 114 by the annual rate. At 8%, an investment triples in roughly 14.25 years. It is the tripling companion to the Rule of 72.',
    tags: ['rule of 114', 'tripling', 'finance'],
    body: `## Tripling time

The Rule of 72 answers "when do I double?" The Rule of 114 answers "when do I triple?" Divide 114 by the annual rate:

$$T_{3\\times} \\approx \\frac{114}{r\\%}$$

The exact constant is $100\\ln(3)/\\ln(2) \\approx 114.96$ for continuous growth; 114 is the memorable rounded version.

## Examples

| Annual return | Rule of 114 | Exact (annual compounding) |
| --- | --- | --- |
| 4% | 28.5 years | 28.0 years |
| 6% | 19.0 years | 18.9 years |
| 8% | 14.25 years | 14.3 years |
| 10% | 11.4 years | 11.6 years |

## Relationship to doubling

Tripling is not the same as one and a half doublings. Two doublings give 4×; tripling sits between, so its time is about 1.585× the doubling time. That is why 114 ≈ 72 × 1.585.

## Caveat

As with all shortcuts, accuracy falls at high rates. Use the exact formula when precision matters.`,
    faq: [
      { question: 'What is the Rule of 114?', answer: 'A shortcut for estimating tripling time: divide 114 by the annual rate as a percentage. At 6%, money triples in about 19 years.' },
      { question: 'Why 114?', answer: 'Tripling takes about 1.585 doubling periods, and 72 × 1.585 ≈ 114. The exact continuous constant is about 114.96.' },
    ],
  },
  {
    category: 'rules',
    slug: 'rule-of-144',
    title: 'Rule of 144: Fourfold (Quadrupling) Time',
    description: 'The Rule of 144 estimates how long it takes to quadruple your money. Learn why it equals two doublings and how it cross-checks Rule of 72.',
    summary: 'The Rule of 144 estimates quadrupling time by dividing 144 by the annual rate. Because fourfold growth equals two doublings, it is exactly twice the Rule of 72 — a useful internal consistency check.',
    tags: ['rule of 144', 'quadrupling', 'finance'],
    body: `## Fourfold growth

The Rule of 144 estimates the time to grow an investment to four times its starting value:

$$T_{4\\times} \\approx \\frac{144}{r\\%}$$

At 8%, that is $144/8 = 18$ years — exactly double the Rule of 72 estimate of 9 years.

## Why it works

Quadrupling is two consecutive doublings. At a constant rate each doubling takes the same amount of time, so the total is simply 2 × doubling time. Since doubling is $72/r$, quadrupling is $144/r$.

## Cross-check your numbers

This relationship is a free sanity check: if your doubling estimate is 7 years, your quadrupling estimate must be 14. If the two disagree, one calculation is wrong.

## Beyond fourfold

| Multiple | Shortcut constant |
| --- | --- |
| 2× | 72 |
| 3× | 114 |
| 4× | 144 |
| 8× | 216 |

## Caveat

The clean 2× relationship holds because the rate is constant. With changing returns, each doubling period can differ.`,
    faq: [
      { question: 'What is the Rule of 144?', answer: 'A shortcut for estimating how long an investment takes to quadruple: divide 144 by the annual rate. At 8%, about 18 years.' },
      { question: 'Why is Rule of 144 exactly twice Rule of 72?', answer: 'Fourfold growth is two doublings, and each doubling takes the same time at a constant rate: 2 × (72 / r) = 144 / r.' },
    ],
  },
  {
    category: 'rules',
    slug: 'rule-of-72-vs-70',
    title: 'Rule of 72 vs Rule of 70: Which Is More Accurate?',
    description: 'Compare the Rule of 72 and Rule of 70 side by side. Learn which one wins at each growth rate and when to use the exact logarithmic formula instead.',
    summary: 'Rule 70 and Rule 72 both estimate doubling time by dividing a constant by the growth rate. Rule 70 is closer for low rates; Rule 72 wins near 8%. This page compares them across the full range.',
    tags: ['rule of 72', 'rule of 70', 'comparison'],
    body: `import DoublingCalculator from '~/components/calculator/DoublingCalculator.astro';

## Two constants, one idea

Both rules divide a constant by the percentage growth rate:

- Rule 70: $T \\approx 70/r\\%$
- Rule 72: $T \\approx 72/r\\%$

They rest on the fact that $100\\ln 2 \\approx 69.3$, so any constant near 69–72 lands close for typical rates.

<DoublingCalculator id="compare-calculator" defaultRate={8} showAccuracy={true} />

## Which wins where

| Annual rate | Closest shortcut | Reason |
| --- | --- | --- |
| 1–4% | Rule 70 | Close to 69.3; low-rate regimes |
| 5–7% | Either | Difference is under 0.1 years |
| 8–10% | Rule 72 | Corrects for discrete compounding |
| 15%+ | Neither | Use the exact formula |

## Why 72 won in finance

72 divides cleanly by 2, 3, 4, 6, 8, 9 and 12 — common rate values that make mental math painless. Rule 70 remains the standard in demography and macroeconomics, where rates are small.

## Practical advice

Pick the divisor that makes the mental division easiest. When the number matters, run it through the calculator and read the exact result.`,
    faq: [
      { question: 'Which is more accurate, Rule 70 or Rule 72?', answer: 'Rule 70 is closer at low rates (1–4%), Rule 72 is closer around 6–10%. Neither is exact; use the logarithmic formula for precision.' },
      { question: 'Why do textbooks prefer Rule of 72?', answer: 'Because 72 divides evenly by many common rates and is slightly more accurate near 8%, a typical equity return assumption.' },
      { question: 'When should I abandon both shortcuts?', answer: 'Above roughly 15% growth, the gap to the exact answer becomes material. Use the exact formula instead.' },
    ],
  },

  // ── scenarios (6) ──────────────────────────────────────────────────────
  {
    category: 'scenarios',
    slug: 'inflation-halving',
    title: 'Rule of 72 Inflation: How Fast Does Money Lose Half Its Value?',
    description: 'Use the Rule of 72 to estimate how long it takes inflation to halve purchasing power. Worked examples at 2%, 3%, 5% and 10% inflation.',
    summary: 'At 3% inflation, prices roughly double in 24 years — meaning your cash loses half its purchasing power. This page applies the Rule of 72 to inflation with worked examples and the exact formula.',
    tags: ['inflation', 'rule of 72', 'purchasing power'],
    body: `## Inflation runs the doubling math backwards

The Rule of 72 gives the time for a quantity to double. Applied to prices, it tells you when the cost of living doubles — which is the same as your money halving in purchasing power.

$$T \\approx \\frac{72}{i\\%}$$

At 3% inflation, $72/3 = 24$ years. The exact discrete answer is 23.45 years.

## Worked examples

| Inflation rate | Rule of 72 | Exact halving time | $100 becomes worth |
| --- | --- | --- | --- |
| 2% | 36 years | 35.0 years | $50 after 35 years |
| 3% | 24 years | 23.45 years | $50 after 23.5 years |
| 5% | 14.4 years | 14.2 years | $50 after 14 years |
| 10% | 7.2 years | 7.27 years | $50 after 7 years |

## What this means in practice

A savings account paying 1% while inflation runs at 3% loses about 2% of real value per year. Over 24 years, half the purchasing power is gone even though the nominal balance grew.

## Caveat

Inflation is measured with a basket of goods and varies by country and category. Use the calculator as an orientation, not a forecast.`,
    faq: [
      { question: 'How long does it take inflation to halve money?', answer: 'Divide 72 by the inflation rate. At 3%, prices double in about 24 years, so cash loses half its purchasing power in that time.' },
      { question: 'Does the Rule of 72 work for halving?', answer: 'Yes, approximately. Halving at rate i is the mirror of doubling at rate i, so the same shortcut applies.' },
    ],
  },
  {
    category: 'scenarios',
    slug: 'debt-doubling',
    title: 'How Fast Does Debt Double? Credit Card and Loan Compounding',
    description: 'See how quickly credit card balances and high-interest debt can double. Apply doubling time to APRs from 5% to 30% with monthly compounding.',
    summary: 'At a 20% APR with monthly compounding, debt doubles in roughly 3.6 years. This page shows how doubling time exposes the cost of high-interest borrowing.',
    tags: ['debt', 'credit card', 'compounding'],
    body: `## Debt compounds against you

The same math that grows an investment grows a debt. A credit card charging 20% APR compounded monthly has an effective annual rate above 21%, so the balance doubles in a little over 3.5 years if no payments are made.

## Worked examples (monthly compounding)

| APR | Effective annual rate | Doubling time |
| --- | --- | --- |
| 5% | 5.12% | 13.9 years |
| 10% | 10.47% | 6.9 years |
| 15% | 16.08% | 4.6 years |
| 20% | 21.94% | 3.5 years |
| 25% | 28.07% | 2.8 years |

## Why minimum payments feel endless

Minimum payments are often calculated as a small percentage of the balance. When interest accrues faster than the payment reduces principal, the effective balance can keep growing — the doubling clock keeps running.

## The practical takeaway

Cutting the rate in half roughly doubles the time debt has to grow. Refinancing a 20% balance to 10% turns a 3.5-year doubling into a 7-year one — a huge difference in total interest.`,
    faq: [
      { question: 'How fast does credit card debt double?', answer: 'At a 20% APR compounded monthly, a balance doubles in about 3.5 years if no payments are made. At 25%, roughly 2.8 years.' },
      { question: 'Does doubling time include minimum payments?', answer: 'No. It assumes a constant rate and no payments, showing the raw compounding force. Payments change the calculation entirely.' },
    ],
  },
  {
    category: 'scenarios',
    slug: 'fee-drag',
    title: 'How Management Fees Change Doubling Time',
    description: 'A 1% annual fee sounds small — but it can add years to doubling time. See how expense ratios and advisory fees compound over decades.',
    summary: 'A 1% fee can extend doubling time by more than a year at a 7% gross return. This page quantifies fee drag in terms of doubling time rather than abstract percentages.',
    tags: ['fees', 'investing', 'expense ratio'],
    body: `## Fees are negative compounding

Every annual fee reduces the rate that actually compounds. A fund returning 7% gross with a 1% expense ratio compounds at 6% net — and the effect grows with time.

| Gross return | Fee | Net return | Doubling time (gross → net) |
| --- | --- | --- | --- |
| 7% | 0% | 7% | 10.2 → 10.2 years |
| 7% | 1% | 6% | 10.2 → 11.9 years |
| 7% | 2% | 5% | 10.2 → 14.2 years |
| 10% | 1% | 9% | 7.3 → 8.0 years |

## Over multiple doublings

A 1% fee over 30 years does not just cost 30% of returns — it can mean the difference between three doublings (8×) and two and a half (about 5.7×). The gap widens because each doubling takes longer.

## Advisory fees

A 1% advisory fee on top of a 0.2% fund fee compounds the drag. When evaluating any ongoing cost, subtract it from the gross return before estimating doubling time.

## Caveat

Fees may buy services with real value. This page isolates the arithmetic, not the decision.`,
    faq: [
      { question: 'How much does a 1% fee affect doubling time?', answer: 'At a 7% gross return, a 1% fee extends doubling time from about 10.2 to 11.9 years — roughly 17 months.' },
      { question: 'Do fees compound?', answer: 'Yes. Each annual fee is taken from a balance that would otherwise have grown, so the long-run effect is larger than the sum of annual fees.' },
    ],
  },
  {
    category: 'scenarios',
    slug: 'fire-doublings',
    title: 'Doubling Time and FIRE: Planning Multiple Doublings',
    description: 'Use doubling time to plan a FIRE journey. Work backwards from your target number and see how many doublings stand between you and financial independence.',
    summary: 'FIRE is a series of doublings, not a single leap. This page shows how to count the doublings to your target and how each one shortens or lengthens with your savings rate.',
    tags: ['FIRE', 'investing', 'planning'],
    body: `## FIRE is a counting problem

If your portfolio needs to reach 25× your annual spending, and you are starting from 1×, you need $\\log_2(25) \\approx 4.64$ doublings. At a 7% real return each doubling takes about 10.2 years — roughly 47 years of pure compounding.

## Savings rate changes the count

Compounding alone is slow. Contributions shorten the journey because you are not waiting for every doubling to happen passively:

| Savings rate | Approx. years to FIRE (7% real) |
| --- | --- |
| 10% | ~50 years |
| 25% | ~32 years |
| 50% | ~17 years |
| 70% | ~9 years |

## Use doubling time as a sanity check

- If your plan needs 6 doublings in 20 years, each must take 3.3 years — an unrealistic 22% real return.
- If you need 4 doublings in 30 years, each can take 7.5 years — a plausible 9.6% real return.

## Caveat

Returns are volatile and taxes are real. Doubling time is a planning heuristic, not a projection.`,
    faq: [
      { question: 'How many doublings do I need to retire?', answer: 'For a 4% withdrawal rate you need about 25× annual spending, which is roughly 4.6 doublings from a 1× starting point.' },
      { question: 'Does doubling time include contributions?', answer: 'No. It assumes a lump sum growing at a constant rate. Regular contributions shorten the path substantially.' },
    ],
  },
  {
    category: 'scenarios',
    slug: 'salary-doubling',
    title: 'How Long Does It Take to Double Your Salary?',
    description: 'Apply doubling time to income growth. See how long it takes to double a salary at 3%, 5%, 8% and 10% annual raises, and what it means for living standards.',
    summary: 'A 5% annual raise doubles a salary in about 14 years. This page applies the doubling formula to income growth and compares raises with inflation.',
    tags: ['salary', 'income', 'growth'],
    body: `## Raises compound too

A salary growing at a steady annual rate follows the same doubling math as an investment. Divide 72 by the raise percentage for a quick estimate.

| Annual raise | Rule of 72 | Exact doubling time |
| --- | --- | --- |
| 3% | 24 years | 23.45 years |
| 5% | 14.4 years | 14.21 years |
| 8% | 9 years | 9.01 years |
| 10% | 7.2 years | 7.27 years |

## Real income growth

If raises match inflation at 3%, your real income does not grow — your salary doubles in nominal terms while prices double too. Only raises above inflation improve living standards.

## Career implications

Early-career raises often exceed 8% because you are moving from a low base. Later raises tend toward 3–5%. This means the fastest doublings usually happen in the first decade of a career.`,
    faq: [
      { question: 'How long to double a salary with 5% raises?', answer: 'About 14 years (72 / 5 = 14.4). The exact annual-compounding result is 14.2 years.' },
      { question: 'Does a raise above inflation matter?', answer: 'Yes. Only the portion above inflation increases real purchasing power. A 5% raise with 3% inflation is roughly a 2% real raise.' },
    ],
  },
  {
    category: 'scenarios',
    slug: 'population-doubling',
    title: 'Population Doubling Time: Formula and Examples',
    description: 'Calculate how long it takes a population, city or species to double at a constant growth rate. Rule of 70 examples for demography and ecology.',
    summary: 'Population growth is the classic Rule of 70 use case. At 1.5% annual growth a city doubles in about 47 years. This page explains the formula and why demographers prefer 70 over 72.',
    tags: ['population', 'rule of 70', 'demography'],
    body: `## Low rates, long horizons

Population growth usually runs between 0.5% and 3% per year, which is exactly where the Rule of 70 is most accurate. Divide 70 by the growth percentage:

$$T \\approx \\frac{70}{r\\%}$$

## Examples

| Growth rate | Rule of 70 | Exact doubling time |
| --- | --- | --- |
| 0.5% | 140 years | 138.8 years |
| 1.0% | 70 years | 69.7 years |
| 1.5% | 46.7 years | 46.6 years |
| 2.0% | 35 years | 35.0 years |
| 3.0% | 23.3 years | 23.45 years |

## Why demographers use 70

The exact constant is $100\\ln 2 = 69.3$. At the low rates typical of demography, rounding to 70 is closer than rounding to 72, and the mental arithmetic stays easy.

## Beyond human populations

The same formula applies to bacteria, animal populations, website users, and any quantity growing at a roughly constant percentage per period.`,
    faq: [
      { question: 'How do you calculate population doubling time?', answer: 'Divide 70 by the annual growth percentage. At 2% growth, a population doubles in about 35 years.' },
      { question: 'Why do demographers use Rule of 70?', answer: 'Because population growth rates are low and 70 is closer to the exact constant 69.3 than 72 is.' },
    ],
  },

  // ── guides (4) + methodology (1) = 5, total 20 ─────────────────────────
  {
    category: 'guides',
    slug: 'doubling-time-formula',
    title: 'The Doubling Time Formula: Derivation and Worked Examples',
    description: 'Derive the doubling time formula from compound growth. Learn both the exact logarithmic formula and the Rule of 72 approximation, with worked examples.',
    summary: 'Doubling time comes from solving 2 = (1+r)^t for t. This guide derives both the exact logarithmic formula and the Rule of 72 shortcut, then works through examples at several rates.',
    tags: ['formula', 'mathematics', 'guide'],
    body: `## Start from compound growth

If a value grows at rate $r$ per period, after $t$ periods it is:

$$V(t) = V_0(1+r)^t$$

Doubling means $V(t) = 2V_0$. Cancel $V_0$ and solve for $t$:

$$2 = (1+r)^t \\;\\Rightarrow\\; t = \\frac{\\ln 2}{\\ln(1+r)}$$

## The continuous version

If growth accrues smoothly rather than in discrete steps, replace $(1+r)^t$ with $e^{rt}$:

$$2 = e^{rt} \\;\\Rightarrow\\; t = \\frac{\\ln 2}{r}$$

## The shortcut

For small $r$, $\\ln(1+r) \\approx r$, so $t \\approx 0.693/r$. Multiplying numerator and denominator by 100 gives $69.3/r\\%$. Rounding to 70 or 72 makes mental division easier.

## Worked example

At 7% annual compounding: $t = \\ln 2 / \\ln 1.07 = 0.6931 / 0.0677 = 10.24$ years. Rule of 72 gives $72/7 = 10.29$ — a difference of about one month.

## Common mistakes

1. Using a monthly rate but reporting years.
2. Using an arithmetic average when returns vary.
3. Applying the shortcut at rates above 20%.`,
    faq: [
      { question: 'What is the doubling time formula?', answer: 'For discrete growth: T = ln(2) / ln(1 + r). For continuous growth: T = ln(2) / r. The Rule of 72 is a mental approximation of the discrete form.' },
      { question: 'Why does the natural log appear?', answer: 'Because the growth equation is exponential. Taking logs is the standard way to solve for the exponent t.' },
    ],
  },
  {
    category: 'guides',
    slug: 'rule-of-72-accuracy',
    title: 'Rule of 72 Accuracy Table: 1% to 30% Compared',
    description: 'A complete accuracy table for the Rule of 72 from 1% to 30%. See the error in years and percent against the exact doubling formula at every rate.',
    summary: 'Rule of 72 is remarkably accurate near 8% but drifts at the extremes. This guide presents a full 1%–30% table with exact values and signed errors for Rule 70, 72 and 69.3.',
    tags: ['accuracy', 'rule of 72', 'reference'],
    body: `import DoublingCalculator from '~/components/calculator/DoublingCalculator.astro';

## The full comparison

The table below the calculator compares Rule 70, Rule 72 and Rule 69.3 against the exact discrete result for every rate from 1% to 30%.

<DoublingCalculator id="accuracy-calculator" defaultRate={8} showAccuracy={true} />

## Reading the error column

A positive error means the shortcut overestimates doubling time (it is too conservative). A negative error means it underestimates (too optimistic).

## Where each rule is best

- **1–4%**: Rule 70 is closest, typically within 0.1 years.
- **5–7%**: Either rule works; both are within 0.1 years.
- **8–10%**: Rule 72 is closest, often within 0.05 years.
- **15%+**: All shortcuts drift; use the exact formula.

## Why the error changes sign

Rule 72 is larger than the exact constant 69.3, so at low rates it overestimates. Discrete compounding pushes the true denominator slightly above 69.3 at higher rates, which eventually flips the sign near 8%.`,
    faq: [
      { question: 'At what rate is Rule of 72 most accurate?', answer: 'Around 8% under annual compounding, where the error is essentially zero (about 9.00 vs 9.01 years).' },
      { question: 'How wrong is Rule of 72 at 20%?', answer: 'It gives 3.6 years against an exact 3.80 years — about 5% low. At that rate, use the exact formula.' },
    ],
  },
  {
    category: 'guides',
    slug: 'history-of-rule-of-72',
    title: 'Who Invented the Rule of 72? A Brief History',
    description: 'Trace the origin of the Rule of 72 from Luca Pacioli in 1494 to its modern use in finance textbooks, and learn why 72 became the standard divisor.',
    summary: 'The Rule of 72 predates modern finance by centuries. This guide traces its likely origin to Luca Pacioli\'s 1494 arithmetic text and explains why 72, rather than the exact 69.3, became the popular choice.',
    tags: ['history', 'rule of 72', 'origin'],
    body: `## A Renaissance origin

The earliest known published version appears in Luca Pacioli's *Summa de arithmetica* (Venice, 1494). Pacioli posed a problem about capital doubling at 4% per year and used a rule equivalent to dividing 72 by the rate.

## Why 72 and not 69.3

The exact constant was not the goal. Merchants needed a number that divided cleanly by common rates. 72 has divisors 2, 3, 4, 6, 8, 9, 12 — far more useful in mental arithmetic than 69.3.

## From merchant math to finance textbook

By the 19th and 20th centuries the rule was standard in actuarial and finance education. It survives today because it is memorable, fast, and accurate in the range most investors care about.

## Related rules

Once 72 was established, companion constants followed naturally: 114 for tripling, 144 for quadrupling, and 70 for low-rate populations. All are variations on the same logarithmic idea.

## Caveat on attribution

Some sources cite earlier Islamic and Indian arithmetic traditions. Pacioli's text is the earliest widely documented European publication, not necessarily the absolute first appearance.`,
    faq: [
      { question: 'Who invented the Rule of 72?', answer: 'The earliest well-documented European publication is Luca Pacioli\'s Summa de arithmetica (1494). Earlier origins in other mathematical traditions are possible but less clearly documented.' },
      { question: 'Why is 72 used instead of the exact 69.3?', answer: '72 divides cleanly by many common rates, making mental arithmetic practical. It also compensates for discrete compounding near 8%.' },
    ],
  },
  {
    category: 'guides',
    slug: 'nominal-vs-real-doubling',
    title: 'Nominal vs Real Doubling Time: The Fisher Equation Explained',
    description: 'Learn why nominal doubling time can mislead and how to calculate real (inflation-adjusted) doubling time using the Fisher equation.',
    summary: 'A 7% return with 3% inflation is not a 7% real return. This guide explains the Fisher equation, shows why subtracting inflation is only an approximation, and compares nominal and real doubling times.',
    tags: ['inflation', 'real return', 'guide'],
    body: `## Two different clocks

Nominal doubling time measures when the number on your statement doubles. Real doubling time measures when your purchasing power doubles. Under inflation, the second clock runs slower.

## The Fisher equation

The exact relation between nominal return $n$, inflation $i$ and real return $r$ is:

$$1 + r = \\frac{1+n}{1+i}$$

At 7% nominal and 3% inflation: $r = 1.07/1.03 - 1 = 3.88\\%$. Simply subtracting gives 4%, which is close but not exact.

## Doubling time comparison

| Scenario | Nominal doubling | Real doubling |
| --- | --- | --- |
| 7% return, 0% inflation | 10.2 years | 10.2 years |
| 7% return, 3% inflation | 10.2 years | 18.2 years |
| 10% return, 3% inflation | 7.3 years | 10.3 years |

## Why this matters

A retirement plan built on nominal doublings can be badly underfunded in real terms. Use the real return whenever the question is about what money can buy, not how many digits it has.

## Practical rule

If inflation is below 3% and returns are below 10%, subtracting is a reasonable shortcut. Outside that range, use the Fisher equation.`,
    faq: [
      { question: 'What is the Fisher equation?', answer: 'It relates nominal and real interest rates: (1 + real) = (1 + nominal) / (1 + inflation). It is the exact way to adjust returns for inflation.' },
      { question: 'Can I subtract inflation from return?', answer: 'For small rates that is a decent approximation. The Fisher equation is exact and diverges more as rates rise.' },
    ],
  },
  {
    category: 'guides',
    slug: 'methodology',
    title: 'Methodology, Sources and How We Calculate',
    description: 'Our calculation methodology, formulas, assumptions and review process. Learn how Doubling Time Calculator keeps every number consistent across pages.',
    summary: 'Every number on this site comes from one shared math module. This page documents the formulas, compounding assumptions, rounding rules, sources and review dates behind the tools.',
    tags: ['methodology', 'sources', 'transparency'],
    body: `## One source of truth

All calculators, tables and examples on this site call the same pure calculation module. No page recomputes a formula independently — this prevents the inconsistency common across template calculator sites.

## Formulas used

- Discrete doubling: $T = \\ln(2)/\\ln(1+r)$
- Continuous doubling: $T = \\ln(2)/r$
- Rule shortcuts: $T \\approx N/r\\%$ for N = 69.3, 70, 72, 114, 144
- Reverse rate: $r = 2^{1/t} - 1$
- Real return (Fisher): $r_{real} = (1+n)/(1+i) - 1$

## Assumptions

1. Rates are constant unless stated otherwise.
2. A "period" matches the unit of the input rate.
3. Discrete compounding defaults to once per period.
4. Taxes, fees and changing rates are excluded unless the page says so.
5. Results are rounded to two decimals for display only; calculations use full precision.

## Sources

- Investopedia — Rule of 72 definition and examples
- SEC Investor.gov — compound interest educational material
- Luca Pacioli, *Summa de arithmetica* (1494) — historical reference
- Standard mathematical identities for logarithms and exponentials

## Review process

Formulas are reviewed against the exact logarithmic results; accuracy tables are generated programmatically. Pages carry a last-updated date and are rechecked when related formulas or assumptions change.

## Disclaimer

This site is educational. Results are estimates, not financial advice.`,
    faq: [
      { question: 'Where do your formulas come from?', answer: 'They are standard mathematical identities for exponential growth, cross-checked against educational sources such as Investopedia and SEC Investor.gov.' },
      { question: 'How do you keep numbers consistent?', answer: 'Every tool and table calls one shared calculation module, so the same input always produces the same output across the entire site.' },
    ],
  },
];

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

let created = 0;
let skipped = 0;
for (const page of pages) {
  const dir = path.join(ROOT, page.category);
  const file = path.join(dir, `${page.slug}.mdx`);
  if (await exists(file)) {
    skipped += 1;
    continue;
  }
  await mkdir(dir, { recursive: true });
  const tags = JSON.stringify(page.tags);
  const faq = JSON.stringify(page.faq, null, 2)
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
  const content = `---\ntitle: ${JSON.stringify(page.title)}\ndescription: ${JSON.stringify(page.description)}\ncategory: ${page.category}\ndate: ${DATE}\nlastModified: ${DATE}\ntags: ${tags}\nsummary: ${JSON.stringify(page.summary)}\nauthor: Doubling Time Calculator\n\nfaq: ${faq}\n---\n\n${page.body}\n`;
  await writeFile(file, content, 'utf8');
  created += 1;
}

console.log(`Created ${created} pages, skipped ${skipped}, total ${pages.length}`);
