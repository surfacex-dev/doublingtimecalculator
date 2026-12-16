/**
 * Contract tests for the `*.pages.dev` retirement.
 *
 * Two independent mechanisms keep the duplicate host out of the index, and
 * each one has a way to silently rot:
 *
 *   1. The account-level Bulk Redirect (301/308) — configured in the
 *      Cloudflare dashboard, NOT in this repo. Nothing here can assert it
 *      exists, but the script that creates it is asserted.
 *   2. The host-scoped `X-Robots-Tag: noindex` rules in `public/_headers` —
 *      lives in this repo and always deploys with the site. It is the belt
 *      to that braces: if the Bulk Redirect is missing or gets rolled back
 *      by someone else, the duplicate host is still not indexable.
 *
 * The failure mode this file exists to prevent: someone renames the site,
 * edits the `_headers` block, or the project name changes, and the
 * noindex rules stop matching — while the canonical tag keeps pointing at
 * the custom domain and the duplicate host quietly comes back.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const read = (rel: string) =>
  readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

const headers = read('public/_headers');

/**
 * Split a `_headers` file into its rule blocks: URL pattern → header lines.
 *
 * A URL pattern sits at column zero; its header lines are indented. The
 * indentation is the only reliable signal — both halves can contain a
 * colon (a pattern is `https://host/path`, a header is `Name: value`), so
 * the colon cannot be used to tell them apart.
 */
function parseHeaderRules(source: string): Map<string, string[]> {
  const rules = new Map<string, string[]>();
  let current: string | null = null;
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (/^\s/.test(rawLine)) {
      // Indented → a header line belonging to the rule above.
      if (current && line.includes(':')) rules.get(current)?.push(line);
      continue;
    }
    // Un-indented → the URL pattern that starts a new rule.
    current = line;
    rules.set(current, []);
  }
  return rules;
}

describe('pages.dev duplicate-host protection', () => {
  test('the production pages.dev alias is marked noindex', () => {
    // `:project` is a Pages placeholder that resolves to the project name.
    expect(headers).toMatch(/^https:\/\/:project\.pages\.dev\/\*\s*$/m);
  });

  test('the per-deployment pages.dev aliases are marked noindex', () => {
    // Without this rule the <hash>.<project>.pages.dev hosts — the ones
    // the deploy log prints — stay indexable and split the site's signals.
    expect(headers).toMatch(/^https:\/\/:version\.:project\.pages\.dev\/\*\s*$/m);
  });

  test('both pages.dev rules carry the noindex directive', () => {
    const rules = parseHeaderRules(headers);
    for (const pattern of [
      'https://:project.pages.dev/*',
      'https://:version.:project.pages.dev/*',
    ]) {
      const block = rules.get(pattern);
      expect(block, `missing rule block for ${pattern}`).toBeDefined();
      expect(
        block?.some((h) => /^x-robots-tag:\s*noindex/i.test(h)),
        `${pattern} must set X-Robots-Tag: noindex`,
      ).toBe(true);
    }
  });

  test('the custom domain itself is never marked noindex', () => {
    // The single worst outcome of a mis-scoped rule: the live site falls
    // out of the index entirely. Nothing host-scoped may target it.
    expect(headers).not.toMatch(/doublingtimecalculator\.net\s*$/m);
    expect(headers).not.toMatch(/^https:\/\/doublingtimecalculator\.net/m);
  });

  test('no domain-level redirect is attempted through _redirects', () => {
    // Pages' `_redirects` source is a PATH, not a host. A rule like
    // `https://x.pages.dev/* https://example.com/:splat 301` is accepted by
    // the parser and then never matches — a rule that looks live and does
    // nothing. If a `_redirects` file ever appears, it must stay path-only.
    let redirects = '';
    try {
      redirects = read('public/_redirects');
    } catch {
      return; // No _redirects file — nothing to police.
    }
    expect(redirects).not.toMatch(/pages\.dev/);
  });
});

describe('deployment marker header rule', () => {
  test('the header path matches the file the build actually writes', () => {
    // A stale path applies `Cache-Control: no-store` to a file that does
    // not exist, while the real marker keeps the default cache headers —
    // which is exactly how a deploy-marker check starts reading a stale
    // commit. The two names must move together.
    const writer = read('scripts/write-indexnow-key.ts');
    expect(writer).toContain('doublingtimecalculator-deploy.txt');

    const rules = parseHeaderRules(headers);
    const marker = rules.get('/.well-known/doublingtimecalculator-deploy.txt');
    expect(marker, '_headers must scope the deploy marker by its real path').toBeDefined();
    expect(marker?.some((h) => /^cache-control:\s*no-store/i.test(h))).toBe(true);
  });

  test('no header rule targets the retired anvilwiki marker path', () => {
    expect(headers).not.toContain('anvilwiki-deploy.txt');
  });
});

describe('Bulk Redirect script contract', () => {
  const script = read('scripts/setup-pages-dev-redirect.ts');

  test('the script is wired into package.json', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts['setup-pages-dev-redirect']).toContain('setup-pages-dev-redirect.ts');
  });

  test('it creates a Bulk Redirect List of kind redirect', () => {
    expect(script).toContain("kind: 'redirect'");
  });

  test('it also creates the rule that makes the list active', () => {
    // Creating the list alone leaves the redirect inert: the list is only
    // consulted once a rule in the http_request_redirect phase references
    // it. Asserting both halves keeps the script from shipping a
    // half-working redirect.
    expect(script).toContain('http_request_redirect');
    expect(script).toContain('from_list');
    expect(script).toContain('entrypoint');
  });

  test('the redirect covers deployment aliases and preserves the path', () => {
    expect(script).toContain('include_subdomains: true');
    expect(script).toContain('subpath_matching: true');
    expect(script).toContain('preserve_query_string: true');
    expect(script).toContain('preserve_path_suffix: true');
  });

  test('it defaults to 308 and accepts 301 as well', () => {
    expect(script).toContain('--status');
    expect(script).toMatch(/status !== 301 && status !== 308/);
  });

  test('it never deletes an unrelated ruleset rule', () => {
    // The account ruleset is shared with every other site on the account.
    // Replacing it wholesale would silently break someone else's redirect.
    expect(script).toContain('others');
    expect(script).not.toMatch(/method:\s*'DELETE'/);
  });
});
