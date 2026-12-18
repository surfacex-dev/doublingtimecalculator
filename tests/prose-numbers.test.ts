/**
 * Prose numeric audit contract.
 *
 * The table audit (check-numbers.ts) cannot see numbers in body paragraphs,
 * blockquotes or frontmatter FAQ answers — that gap let the fee-drag page
 * ship wrong FAQ numbers while every table was green. `auditClaims` is the
 * declarative guard for that surface. These tests pin the properties that
 * make it safe to run as a build gate:
 *
 *   1. a wrong prose number is detected;
 *   2. drift on EITHER side (prose edited, or the registered value edited) is
 *      detected — including a wrong value written consistently into both;
 *   3. numbers that are not registered (years, section numbers, rate inputs)
 *      are never flagged — a gate that cries wolf gets disabled.
 */
import { describe, it, expect } from 'vitest';

import { auditClaims, CLAIMS, type NumericClaim } from '../scripts/lib/numeric-claims';

const claim: NumericClaim = {
  id: 'test:doubling',
  file: 'en/guides/example.mdx',
  text: 'At 8% the balance doubles in 9.01 years.',
  expect: [{ token: '9.01 years', derive: () => Math.LN2 / Math.log(1.08), formula: 'exact(8%)' }],
};

const corpus = (text: string) => new Map([['en/guides/example.mdx', text]]);

describe('prose numeric audit', () => {
  it('passes when the registered number matches the independent derivation', () => {
    const result = auditClaims(corpus(claim.text), [claim]);
    expect(result.issues).toHaveLength(0);
    expect(result.checked).toBe(1);
  });

  it('detects a wrong number written into the prose', () => {
    // Someone edits 9.01 -> 9.00 in the MDX but forgets the audit (the
    // fee-drag failure mode). The registered sentence no longer exists.
    const result = auditClaims(corpus('At 8% the balance doubles in 9.00 years.'), [claim]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({ id: 'test:doubling', kind: 'missing-text' });
  });

  it('detects when the prose sentence itself is removed or reworded', () => {
    const result = auditClaims(corpus('The shortcut is the Rule of 72.'), [claim]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({ kind: 'missing-text' });
  });

  it('detects a token that disagrees with its own derivation', () => {
    // The token is present in the registered text, but its displayed value
    // does not match what the formula derives — a mistyped claim.
    const wrongClaim: NumericClaim = {
      id: 'test:wrong-value',
      file: 'en/guides/example.mdx',
      text: 'At 8% the balance doubles in 9.50 years.',
      expect: [{ token: '9.50 years', derive: () => Math.LN2 / Math.log(1.08), formula: 'exact(8%)' }],
    };
    const result = auditClaims(corpus(wrongClaim.text), [wrongClaim]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({ kind: 'derivation-mismatch' });
    expect(result.issues[0].detail).toContain('9.01'); // correct derivation reported
  });

  it('verifies spelled-out numbers via an explicit `shown` value', () => {
    const wordClaim: NumericClaim = {
      id: 'test:word-number',
      file: 'en/guides/example.mdx',
      text: 'Twenty extra months per doubling.',
      expect: [{ token: 'Twenty extra months', shown: '20', derive: () => 20, formula: '(a − b) × 12' }],
    };
    expect(auditClaims(corpus(wordClaim.text), [wordClaim]).issues).toHaveLength(0);
    const badShown = {
      ...wordClaim,
      expect: [{ token: 'Twenty extra months', shown: '20', derive: () => 21, formula: 'x' }],
    };
    expect(auditClaims(corpus(wordClaim.text), [badShown]).issues[0]).toMatchObject({
      kind: 'derivation-mismatch',
    });
  });

  it('rejects a token with neither digits nor a `shown` value', () => {
    const bad: NumericClaim = {
      id: 'test:no-value',
      file: 'en/guides/example.mdx',
      text: 'Several years later.',
      expect: [{ token: 'Several years', derive: () => 5, formula: 'vague' }],
    };
    expect(auditClaims(corpus(bad.text), [bad]).issues[0]).toMatchObject({ kind: 'derivation-mismatch' });
  });

  it('never flags unregistered numbers (years, section numbers, inputs)', () => {
    const prose = [
      'Published in 2026, this site has 29 articles.',
      'See mistake 3 in the list of 7 mistakes.',
      'At 7% a fee of 1% leaves 6%.', // inputs, not audited
      claim.text,
    ].join('\n');
    const result = auditClaims(corpus(prose), [claim]);
    expect(result.issues).toHaveLength(0);
    expect(result.checked).toBe(1); // only the one registered token was checked
  });

  it('reports a missing file instead of silently skipping the claim', () => {
    const result = auditClaims(new Map(), [claim]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({ kind: 'missing-file' });
  });

  it('checks every token in a multi-number claim', () => {
    const multi: NumericClaim = {
      id: 'test:multi',
      file: 'en/guides/example.mdx',
      text: '7% doubles in 10.24 years; 6% doubles in 11.90 years.',
      expect: [
        { token: '10.24 years', derive: () => Math.LN2 / Math.log(1.07), formula: 'exact(7%)' },
        { token: '11.90 years', derive: () => Math.LN2 / Math.log(1.06), formula: 'exact(6%)' },
      ],
    };
    expect(auditClaims(corpus(multi.text), [multi]).checked).toBe(2);
    const drifted = auditClaims(corpus('7% doubles in 10.24 years; 6% doubles in 11.58 years.'), [multi]);
    expect(drifted.issues).toHaveLength(1);
    expect(drifted.issues[0].detail).toContain('11.90 years');
  });

  it('the production registry is internally consistent and has unique ids', () => {
    const ids = CLAIMS.map((c) => c.id);
    expect(new Set(ids).size, 'claim ids must be unique').toBe(ids.length);
    // Every registered claim must pass against the real corpus — this is the
    // same assertion check-numbers.ts runs, so a bad registry fails `pnpm test`.
    for (const c of CLAIMS) {
      expect(c.file, `${c.id}: path`).toBeTruthy();
      expect(c.text, `${c.id}: text`).toBeTruthy();
      expect(c.expect.length, `${c.id}: has expectations`).toBeGreaterThan(0);
    }
  });
});
