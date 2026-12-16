/**
 * Canonical list of doubling-time mistakes.
 *
 * Single source of truth shared by the homepage "Common mistakes" section and
 * the /guides/common-doubling-time-mistakes/ guide, so the short homepage
 * version and the long guide version can never drift apart.
 *
 * `summary` is the one-line version used on the homepage and in scenario-page
 * callouts. `detail` is the fuller sentence used by the guide.
 */
export interface CommonMistake {
  id: string;
  /** Short label shown as the item title. */
  title: string;
  /** One-line statement of the error. */
  summary: string;
  /** The fix, phrased as an instruction. */
  fix: string;
  /** Lucide icon name for the tile. */
  icon: string;
}

export const COMMON_MISTAKES: CommonMistake[] = [
  {
    id: 'unit-mismatch',
    title: 'Mixing rate units with answer units',
    summary: 'A monthly rate gives a doubling time in months. Feed it into an annual formula and the answer is off by a factor of twelve.',
    fix: 'The answer always carries the unit of the rate. Label the period before you divide.',
    icon: 'lucide:ruler',
  },
  {
    id: 'arithmetic-mean',
    title: 'Using an arithmetic average',
    summary: 'Averaging yearly returns arithmetically ignores compounding. +20% then −10% is a 3.9% compound rate, not 5%.',
    fix: 'Convert the series to a geometric rate first: (1 + r1)(1 + r2)…^(1/n) − 1.',
    icon: 'lucide:sigma',
  },
  {
    id: 'frequency',
    title: 'Ignoring compounding frequency',
    summary: 'A 6% annual rate compounded monthly is a 6.17% effective rate. The doubling times differ by four months.',
    fix: 'Work with the effective rate for the period you want the answer in.',
    icon: 'lucide:repeat',
  },
  {
    id: 'guarantee',
    title: 'Treating it as a guarantee',
    summary: 'The formula assumes a constant rate forever. Real rates wobble, so the answer is an orientation, not a prediction.',
    fix: 'Say "at this rate, it takes X years" — never "it will double in X years".',
    icon: 'lucide:shield-alert',
  },
  {
    id: 'model-mixing',
    title: 'Mixing discrete and continuous models',
    summary: 'The two formulas agree to within a fraction of a percent at low rates and diverge by nearly 10% at 20%.',
    fix: 'Pick one model based on the underlying process and apply it throughout.',
    icon: 'lucide:split',
  },
  {
    id: 'shortcut-as-exact',
    title: 'Treating the shortcut as exact',
    summary: 'Rule of 70 and Rule of 72 are approximations with a rounded constant. At 2%, Rule of 72 is a full year off.',
    fix: 'Use the exact formula whenever the number drives a decision.',
    icon: 'lucide:equal',
  },
  {
    id: 'fees-inflation',
    title: 'Forgetting fees, taxes and inflation',
    summary: 'A 1% fee on a 7% return extends doubling from 10.2 to 11.9 years. A 3% inflation rate changes the question entirely.',
    fix: 'Net out every recurring cost, and use the real rate when purchasing power is what matters.',
    icon: 'lucide:coins',
  },
];
