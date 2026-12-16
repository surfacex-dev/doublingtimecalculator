/**
 * setup-pages-dev-redirect.ts
 *
 * Retire the *.pages.dev host with an account-level Bulk Redirect so every
 * request to it lands on the custom domain.
 *
 * [WHY]: Pages keeps serving the project on `<project>.pages.dev` — and on
 *   the per-deployment `<hash>.<project>.pages.dev` aliases — even after a
 *   custom domain is attached. Those hosts return byte-identical content to
 *   the custom domain, which Google treats as duplicate pages: rankings,
 *   impressions and link equity split across two hosts instead of pooling
 *   on one. The `<link rel="canonical">` in the HTML only nudges Google —
 *   it is a hint, not an instruction, and it merges the hosts slowly and
 *   sometimes not at all.
 *
 *   The redirect has to live at the ACCOUNT level, not the zone level: the
 *   `pages.dev` zone belongs to Cloudflare, so this account cannot write
 *   redirect rules into it. Bulk Redirects are account-scoped, which is
 *   exactly why Cloudflare's own guide ("Redirect *.pages.dev to a custom
 *   domain") uses them.
 *
 *   Two traps this script exists to avoid:
 *   1. A `public/_redirects` file CANNOT do this. Pages' `_redirects` source
 *      is a PATH, not a host — the documentation lists "Domain-level
 *      redirects" as unsupported. A line like
 *      `https://x.pages.dev/* https://example.com/:splat 301` is accepted by
 *      the parser and then never matches anything. It looks live and does
 *      nothing.
 *   2. Creating the list is not enough. A Bulk Redirect List is inert until
 *      a Bulk Redirect Rule in the account's `http_request_redirect` phase
 *      entry point references it. Skipping that step leaves the redirect
 *      silently inactive.
 *
 * [STATUS]: The redirect runs BEFORE Pages, so it costs no worker invocation
 *   and cannot be bypassed by a stale cache.
 *
 * [USAGE]:
 *   pnpm setup-pages-dev-redirect
 *   pnpm setup-pages-dev-redirect -- --status 308
 *   pnpm setup-pages-dev-redirect -- --dry-run
 *
 * [INPUT]: CLOUDFLARE_API_TOKEN (or --env <file>) and CLOUDFLARE_ACCOUNT_ID.
 *   Required token permissions (Account category):
 *     • Account → Bulk URL Redirects → Edit
 *     • Account → Account Filter Lists → Edit
 *     • Account → Account Rulesets → Edit
 *   On an ACCOUNT-scoped token the dashboard labels these
 *   "Mass URL Redirects Write", "Account Rule Lists Write" and
 *   "Account Rule Lists Write" respectively.
 *
 * [BOUND]: Creates and updates ONLY the one list and the one ruleset this
 *   site owns; never touches other lists, rulesets, zones or Pages projects.
 *   It prints the plan and exits without changing anything under --dry-run.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { apiRequest } from './lib/cloudflare-api';

const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID ?? 'e8fff1e331e1c60adb6a2c5d666283af';
const PAGES_HOST = 'doublingtimecalculator.pages.dev';
const CUSTOM_DOMAIN = 'doublingtimecalculator.net';
const LIST_NAME = 'doublingtimecalculator-pages-dev-to-custom';
const LIST_DESCRIPTION = 'Retire *.pages.dev in favour of the canonical custom domain.';
const RULESET_NAME = 'doublingtimecalculator pages.dev redirect';
const REDIRECT_PHASE = 'http_request_redirect';

interface ListItem {
  redirect: {
    source_url: string;
    target_url: string;
    status_code: number;
    include_subdomains: boolean;
    subpath_matching: boolean;
    preserve_query_string: boolean;
    preserve_path_suffix: boolean;
  };
}

interface BulkList {
  id: string;
  name: string;
  kind: string;
  num_items: number;
}

interface Ruleset {
  id: string;
  name: string;
  kind: string;
  phase: string;
  rules: Array<{
    ref?: string;
    id?: string;
    action: string;
    action_parameters?: { from_list?: { name: string; key: string } };
  }>;
}

function fail(message: string): never {
  console.error(`\n❌ ${message}\n`);
  process.exit(1);
}

/** Pull CLOUDFLARE_API_TOKEN=... out of a .env-style file. */
function readFromEnvFile(file: string): string {
  const raw = fs.readFileSync(path.resolve(file), 'utf8').replace(/^\uFEFF/, '');
  const line = raw.split(/\r?\n/).find((l) => /^\s*CLOUDFLARE_API_TOKEN\s*=/.test(l));
  if (!line) fail(`No CLOUDFLARE_API_TOKEN entry in ${file}`);
  return line
    .replace(/^\s*CLOUDFLARE_API_TOKEN\s*=\s*/, '')
    .trim()
    .replace(/^["']/, '')
    .replace(/["']$/, '')
    .trim();
}

function resolveToken(): string {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const envIndex = args.indexOf('--env');
  if (envIndex !== -1) {
    const file = args[envIndex + 1];
    if (!file) fail('--env needs a path to a .env file');
    return readFromEnvFile(file);
  }
  const token = (process.env.CLOUDFLARE_API_TOKEN ?? '').trim();
  if (!token) {
    fail(
      'No token given. Set CLOUDFLARE_API_TOKEN, or pass --env <path-to-.env-file>.\n' +
        '   Required permissions (Account): Bulk URL Redirects → Edit,\n' +
        '   Account Filter Lists → Edit, Account Rulesets → Edit.',
    );
  }
  return token;
}

function flagValue(name: string): string | undefined {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

/**
 * Explain a Cloudflare auth failure in terms of the permission that is
 * actually missing. The rules engine answers 403 with the same generic
 * "Authentication error" for every permission gap, so the endpoint that
 * failed is the only clue available.
 */
function explainFailure(endpoint: string, error: unknown): never {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(`\n❌ ${endpoint} failed.`);
  console.error(`   ${detail}\n`);
  console.error('   Bulk Redirects is an ACCOUNT-level feature. The token needs:');
  console.error('     • Account → Bulk URL Redirects → Edit');
  console.error('     • Account → Account Filter Lists → Edit');
  console.error('     • Account → Account Rulesets → Edit');
  console.error('');
  console.error('   On an account-scoped token the dashboard shows these as');
  console.error('   "Mass URL Redirects Write" and "Account Rule Lists Write".');
  console.error('');
  console.error('   Free-plan accounts get Bulk Redirects too (15 rules, 5 lists).');
  console.error('   Creating one list and one rule fits in that budget.\n');
  process.exit(1);
}

async function findOrCreateList(token: string, dryRun: boolean): Promise<BulkList> {
  const lists = await apiRequest<BulkList[]>(`/accounts/${ACCOUNT_ID}/rules/lists`, token).catch(
    (error: unknown) => explainFailure('GET /accounts/:id/rules/lists', error),
  );

  const existing = (lists ?? []).find((l) => l.name === LIST_NAME);
  if (existing) {
    console.log(`✓ Bulk Redirect List already exists: ${existing.name} (${existing.id})`);
    console.log(`  items: ${existing.num_items}`);
    return existing;
  }

  console.log('→ Creating Bulk Redirect List…');
  if (dryRun) {
    console.log(`  [dry-run] POST /accounts/:id/rules/lists  name=${LIST_NAME} kind=redirect`);
    return { id: 'DRYRUN', name: LIST_NAME, kind: 'redirect', num_items: 0 };
  }

  return apiRequest<BulkList>(`/accounts/${ACCOUNT_ID}/rules/lists`, token, {
    method: 'POST',
    body: { name: LIST_NAME, description: LIST_DESCRIPTION, kind: 'redirect' },
  }).catch((error: unknown) => explainFailure('POST /accounts/:id/rules/lists', error));
}

async function addListItem(
  token: string,
  listId: string,
  status: number,
  dryRun: boolean,
): Promise<void> {
  const item: ListItem = {
    redirect: {
      source_url: PAGES_HOST,
      target_url: `https://${CUSTOM_DOMAIN}`,
      status_code: status,
      // Subdomain matching makes the <hash>.<project>.pages.dev deployment
      // aliases resolve to the same rule, so a stale deployment link cannot
      // land on a second copy of the site.
      include_subdomains: true,
      subpath_matching: true,
      preserve_query_string: true,
      preserve_path_suffix: true,
    },
  };

  console.log('→ Adding the redirect entry to the list…');
  if (dryRun) {
    console.log(`  [dry-run] POST /accounts/:id/rules/lists/${listId}/items`);
    console.log(`  ${PAGES_HOST} → https://${CUSTOM_DOMAIN}  ${status}`);
    console.log(
      '  include_subdomains · subpath_matching · preserve_query_string · preserve_path_suffix',
    );
    return;
  }

  const result = await apiRequest<{ operation_id: string }>(
    `/accounts/${ACCOUNT_ID}/rules/lists/${listId}/items`,
    token,
    { method: 'POST', body: [item] },
  ).catch((error: unknown) => explainFailure('POST /accounts/:id/rules/lists/:id/items', error));

  // Adding items is asynchronous — the API hands back an operation id and
  // the list only contains the entry once the operation completes.
  console.log(`  operation ${result.operation_id} — waiting for it to finish…`);
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const status = await apiRequest<{ status: string; completed?: string }>(
      `/accounts/${ACCOUNT_ID}/rules/lists/bulk_operations/${result.operation_id}`,
      token,
    ).catch((error: unknown) => explainFailure('GET bulk operation status', error));
    if (status.status === 'completed') {
      console.log('  ✓ list updated');
      return;
    }
    if (status.status === 'failed') {
      fail(`The bulk operation failed: ${JSON.stringify(status)}`);
    }
  }
  fail(`The bulk operation did not finish within 30s: ${result.operation_id}`);
}

async function ensureRule(token: string, dryRun: boolean): Promise<void> {
  const entryPoint = await apiRequest<Ruleset | null>(
    `/accounts/${ACCOUNT_ID}/rulesets/phases/${REDIRECT_PHASE}/entrypoint`,
    token,
  ).catch((error: unknown) => explainFailure('GET the redirect-phase entry point', error));

  const rule = {
    ref: 'redirect_pages_dev_to_custom_domain',
    action: 'redirect',
    action_parameters: {
      from_list: { name: LIST_NAME, key: 'http.request.full_uri' },
    },
  };

  if (!entryPoint) {
    console.log('→ Creating the account redirect ruleset…');
    if (dryRun) {
      console.log(`  [dry-run] POST /accounts/:id/rulesets  phase=${REDIRECT_PHASE} kind=root`);
      return;
    }
    await apiRequest<Ruleset>(`/accounts/${ACCOUNT_ID}/rulesets`, token, {
      method: 'POST',
      body: { name: RULESET_NAME, kind: 'root', phase: REDIRECT_PHASE, rules: [rule] },
    }).catch((error: unknown) => explainFailure('POST /accounts/:id/rulesets', error));
    console.log('  ✓ ruleset created');
    return;
  }

  // The phase entry point already exists — replace only our own rule and
  // keep every other rule in it. Rules belonging to other features (and to
  // other sites on this account) must survive untouched.
  const rules = entryPoint.rules ?? [];
  const ours = rules.find(
    (r) => r.ref === rule.ref || r.action_parameters?.from_list?.name === LIST_NAME,
  );
  const others = rules.filter((r) => r !== ours);

  console.log(`→ Updating the existing redirect ruleset (${rules.length} rule(s) present)…`);
  if (dryRun) {
    console.log(`  [dry-run] PUT /accounts/:id/rulesets/${entryPoint.id}`);
    console.log(`  keeping ${others.length} unrelated rule(s) untouched`);
    return;
  }

  await apiRequest<Ruleset>(`/accounts/${ACCOUNT_ID}/rulesets/${entryPoint.id}`, token, {
    method: 'PUT',
    body: {
      name: entryPoint.name,
      kind: entryPoint.kind,
      phase: entryPoint.phase,
      rules: [...others, rule],
    },
  }).catch((error: unknown) => explainFailure('PUT /accounts/:id/rulesets/:id', error));
  console.log(`  ✓ ruleset updated (${others.length} unrelated rule(s) kept)`);
}

async function main(): Promise<void> {
  const token = resolveToken();
  const dryRun = process.argv.includes('--dry-run');
  const statusArg = flagValue('--status');
  const status = statusArg ? Number(statusArg) : 308;

  if (status !== 301 && status !== 308) {
    fail(`--status must be 301 or 308 (got ${statusArg}).`);
  }

  console.log(`Account      : ${ACCOUNT_ID}`);
  console.log(`Source host  : ${PAGES_HOST}`);
  console.log(`Target host  : https://${CUSTOM_DOMAIN}`);
  console.log(`Status code  : ${status}`);
  console.log(`Mode         : ${dryRun ? 'dry run (no changes)' : 'live'}\n`);

  const list = await findOrCreateList(token, dryRun);
  await addListItem(token, list.id, status, dryRun);
  await ensureRule(token, dryRun);

  console.log('\n=== Verify ===');
  console.log('  curl -sI https://doublingtimecalculator.pages.dev/ | grep -i location');
  console.log('  curl -sI https://73b8a2c2.doublingtimecalculator.pages.dev/ | grep -i location');
  console.log('  Expect: 308 (or 301) and a Location pointing at doublingtimecalculator.net\n');
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error));
});
