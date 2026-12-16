/**
 * CI gate contract — the shared composite action (.github/actions/gates)
 * is the single definition of "green" for this repo: CI runs it on every
 * push/PR, and the content pipeline runs the same action before opening a
 * draft PR. If a gate is dropped from the action, it silently stops being
 * enforced while the README still claims it runs.
 *
 * Two things this pins:
 *   1. every gate the site actually depends on is still in the action;
 *   2. the site-specific ones stay site-specific — the numeric audit
 *      (check-numbers) is the reason this site's tables cannot drift from
 *      src/lib/doubling.ts, and it is NOT part of the upstream template's
 *      eight gates, so it must be asserted here rather than assumed.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

const GATES = '.github/actions/gates/action.yml';
const CI = '.github/workflows/ci.yml';

describe('CI gate contract', () => {
  const action = read(GATES);

  test('the composite action runs every gate the site depends on', () => {
    for (const gate of [
      'pnpm lint',
      'pnpm typecheck',
      'pnpm test',
      'pnpm check-config',
      'pnpm build',
      'pnpm check-content',
      'pnpm check-links',
      'pnpm check-i18n',
      // The numeric audit is this site's own gate: every table cell in the
      // MDX corpus is re-derived from src/lib/doubling.ts and compared.
      // Losing it would let a wrong doubling time ship silently.
      'pnpm check-numbers',
    ]) {
      expect(action, `${GATES} must run "${gate}"`).toContain(gate);
    }
  });

  test('the numeric audit is wired before the build (a stale table fails fast)', () => {
    const numbers = action.indexOf('pnpm check-numbers');
    const build = action.indexOf('pnpm build');
    expect(numbers).toBeGreaterThan(-1);
    expect(build).toBeGreaterThan(-1);
    expect(numbers, 'check-numbers should run before the build').toBeLessThan(build);
  });

  test('the action is named for this site and defaults to this domain', () => {
    expect(action).not.toContain('anvil.wiki');
    expect(action).not.toContain('AnvilWiki');
    expect(action).toContain('doublingtimecalculator.net');
  });

  test('network-dependent gates stay out of CI', () => {
    // check-sitemap fetches every URL over HTTP against a running preview
    // server — it is a pre-deploy gate, not a CI gate. Putting it in CI
    // only buys port races and startup timeouts.
    expect(action).not.toContain('check-sitemap');
  });

  test('CI drives the shared action instead of duplicating gate steps', () => {
    const ci = read(CI);
    expect(ci).toContain('./.github/actions/gates');
    expect(ci).not.toContain('anvil.wiki');
  });

  test('CI does not run the upstream template toolchain', () => {
    // apply-template is the multi-site template forker this repo was
    // cloned from. It has nothing to do with a single-site calculator and
    // its e2e job only ever exercised the template's own scripts.
    const ci = read(CI);
    expect(ci).not.toContain('test:e2e');
    expect(ci).not.toContain('apply-template');
    expect(ci).not.toContain('anvil-ops');
  });

  test('every gate the action names exists in package.json scripts', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    const used = [...action.matchAll(/pnpm ([\w:-]+)/g)].map((m) => m[1]);
    for (const script of used) {
      expect(pkg.scripts, `package.json is missing script "${script}"`).toHaveProperty(script);
    }
  });
});
