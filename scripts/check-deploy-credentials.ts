/**
 * check-deploy-credentials.ts
 *
 * Diagnose a Cloudflare credential against the exact endpoints the Deploy
 * workflow needs, and name the missing permission when one is missing.
 *
 * [WHY]: Cloudflare's error messages do not distinguish "this token is dead"
 *   from "this token is alive but not scoped for what you are asking". A
 *   token without the Cloudflare Pages permission answers the Pages endpoint
 *   with `{"code":10000,"message":"Authentication error"}` and HTTP 403 —
 *   the same code a revoked token would produce on some routes. The only way
 *   to tell them apart is to probe endpoints whose permissions differ and
 *   compare the answers.
 *
 *   There is one more trap: `/user/tokens/verify` accepts USER tokens only.
 *   An ACCOUNT token (`cfat_` prefix) is rejected there with
 *   `{"code":1000,"message":"Invalid API Token"}` / HTTP 401 even though it
 *   works perfectly on `/accounts`. Treating that 401 as "the token is dead"
 *   sends you chasing a token that was never broken. Cloudflare documents
 *   the account-level counterpart explicitly: "The /user/tokens/verify
 *   endpoint only verifies user API tokens. Use the account endpoint for
 *   Account API tokens" — `GET /accounts/<id>/tokens/verify`. This script
 *   picks the right endpoint for the token family and uses it.
 *
 * [USAGE]:
 *   pnpm check-deploy-credentials -- <path-to-token-file>
 *   pnpm check-deploy-credentials -- --env <path-to-.env-file>   # read CLOUDFLARE_API_TOKEN= from a .env
 *   pnpm check-deploy-credentials                              # use CLOUDFLARE_API_TOKEN from the environment
 *
 * [BOUND]: The token value is never printed. Only its length, prefix family
 *   and the HTTP status of each probe are reported.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

const ACCOUNT_ID = 'e8fff1e331e1c60adb6a2c5d666283af';
const PAGES_PROJECT = 'doublingtimecalculator';
const API_BASE = 'https://api.cloudflare.com/client/v4';

type Probe = {
  label: string;
  url: string;
  /** What the endpoint proves when it answers 200. */
  proves: string;
};

const PROBES: Probe[] = [
  {
    label: '/accounts',
    url: '/accounts',
    proves: 'the token is valid and can list the account',
  },
  {
    label: 'Pages project',
    url: `/accounts/${ACCOUNT_ID}/pages/projects/${PAGES_PROJECT}`,
    proves: 'the token can deploy to Cloudflare Pages',
  },
  {
    label: 'zone (DNS)',
    url: '/zones?name=doublingtimecalculator.net',
    proves: 'the token can read the zone',
  },
];

function fail(message: string): never {
  console.error(`\n❌ ${message}\n`);
  process.exit(1);
}

/** Extract CLOUDFLARE_API_TOKEN=... from a .env-style file. */
function readFromEnvFile(file: string): string {
  const raw = fs.readFileSync(path.resolve(file), 'utf8');
  const line = raw
    .split(/\r?\n/)
    .find((l) => /^\s*CLOUDFLARE_API_TOKEN\s*=/.test(l));
  if (!line) fail(`No CLOUDFLARE_API_TOKEN entry in ${file}`);
  const value = line.replace(/^\s*CLOUDFLARE_API_TOKEN\s*=\s*/, '').trim();
  return value.replace(/^["']/, '').replace(/["']$/, '').trim();
}

async function probe(
  token: string,
  probe: Probe,
): Promise<{ status: number; body: string; label: string; proves: string }> {
  let lastError = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(`${API_BASE}${probe.url}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return {
        status: response.status,
        body: await response.text(),
        label: probe.label,
        proves: probe.proves,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      await new Promise((resolve) => setTimeout(resolve, 1200 * attempt));
    }
  }
  return { status: 0, body: lastError, label: probe.label, proves: probe.proves };
}

function cloudflareCode(body: string): string {
  try {
    const parsed = JSON.parse(body) as {
      errors?: Array<{ code?: number; message?: string }>;
    };
    const first = parsed.errors?.[0];
    if (first) return `${first.code ?? '?'} ${first.message ?? ''}`.trim();
  } catch {
    /* not JSON */
  }
  return body.slice(0, 120).replace(/\s+/g, ' ');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const envIndex = args.indexOf('--env');

  let token: string;
  if (envIndex !== -1) {
    const file = args[envIndex + 1];
    if (!file) fail('--env needs a path to a .env file');
    token = readFromEnvFile(file);
  } else if (args.length > 0) {
    const resolved = path.resolve(args[0]);
    if (!fs.existsSync(resolved)) fail(`Token file not found: ${resolved}`);
    token = fs.readFileSync(resolved, 'utf8').replace(/^\uFEFF/, '').trim();
  } else {
    token = (process.env.CLOUDFLARE_API_TOKEN ?? '').trim();
    if (!token) fail('No token given: pass a file path, --env <file>, or set CLOUDFLARE_API_TOKEN.');
  }

  const family = token.startsWith('cfat_')
    ? 'account API token (cfat_)'
    : token.startsWith('cfut_')
      ? 'user API token (cfut_)'
      : token.startsWith('cfk_')
        ? 'global API key (cfk_)'
        : 'unrecognized prefix';

  console.log(`\nToken length : ${token.length}`);
  console.log(`Token family : ${family}`);
  console.log(`Account      : ${ACCOUNT_ID}\n`);

  let accountOk = false;
  let pagesOk = false;
  const failures: string[] = [];

  // Verify with the endpoint that matches the token family. Cloudflare:
  // "The /user/tokens/verify endpoint only verifies user API tokens. Use
  // the account endpoint for Account API tokens."
  const verifyPath = token.startsWith('cfat_')
    ? `/accounts/${ACCOUNT_ID}/tokens/verify`
    : '/user/tokens/verify';
  const verify = await probe(token, {
    label: 'token verify',
    url: verifyPath,
    proves: 'the credential is active',
  });
  console.log(`  ${String(verify.status).padEnd(4)} ${verify.label.padEnd(18)} ${verify.proves}`);  if (verify.status !== 200) {
    console.log(`       → ${cloudflareCode(verify.body)}`);
    console.log('');
    console.log('❌ The credential itself is rejected. It is expired, revoked, or invalid.');
    console.log('   Re-copy it from the Cloudflare dashboard and try again.\n');
    process.exit(1);
  }
  try {
    const parsed = JSON.parse(verify.body) as { result?: { status?: string; id?: string } };
    const info = parsed.result;
    if (info?.status) {
      console.log(`       → status: ${info.status}${info.id ? ` (id ${info.id})` : ''}`);
    }
  } catch {
    /* the status line is a nicety, not a requirement */
  }
  console.log('');

  for (const item of PROBES) {
    const { status, body } = await probe(token, item);
    const ok = status === 200;
    console.log(`  ${String(status).padEnd(4)} ${item.label.padEnd(18)} ${item.proves}`);
    if (!ok) {
      console.log(`       → ${cloudflareCode(body)}`);
      failures.push(item.label);
    }
    if (item.label === '/accounts' && ok) accountOk = true;
    if (item.label === 'Pages project' && ok) pagesOk = true;
  }

  console.log('');

  if (pagesOk) {
    console.log('✅ The token can deploy to Cloudflare Pages. It is ready for the Deploy workflow.');
    console.log('   Write it into the repository secret with:');
    console.log('     pnpm setup-deploy-token -- <path-to-this-file>\n');
    return;
  }

  if (!accountOk) {
    console.log('❌ The token does not even pass /accounts — it is expired, revoked, or invalid.');
    console.log('   Re-copy it from the Cloudflare dashboard and try again.\n');
    process.exit(1);
  }

  console.log('⚠️  The token IS valid (it passes /accounts) but it is missing permissions.');
  console.log('');
  console.log('   Fix it in the Cloudflare dashboard:');
  console.log('     My Profile → API Tokens → (this token) → Edit');
  console.log('   or, for an account token:');
  console.log('     Manage account → Account settings → API tokens → (this token) → Edit');
  console.log('');
  console.log('   Add these permissions:');
  console.log('     Account → Cloudflare Pages → Edit');
  console.log('       Account Resources: include ' + ACCOUNT_ID);
  if (failures.includes('zone (DNS)')) {
    console.log('     Zone → DNS → Edit');
    console.log('       Zone Resources: include doublingtimecalculator.net');
  }
  console.log('');
  console.log('   Editing a token keeps its secret value, so the same string keeps working.');
  console.log('   (Rolling the token is what changes the value.)');
  console.log('');
  process.exit(1);
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error));
});
