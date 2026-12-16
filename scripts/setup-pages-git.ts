/**
 * Move this site from a Direct Upload Pages project to a Git-integrated
 * one, so that every push to `main` deploys on its own.
 *
 * [WHY]:    A Direct Upload project never rebuilds on its own — something
 *           has to upload `dist/` explicitly. That "something" was a
 *           GitHub Actions workflow holding a Cloudflare API token, which
 *           makes every deployment depend on a credential that expires,
 *           gets rolled, or gets pasted wrong. A Git-integrated project
 *           has Cloudflare itself build every push: no token, no secret,
 *           nothing to rotate. This script does the switch.
 * [INPUT]:  The local wrangler OAuth credential (scripts/lib/cloudflare-oauth.ts,
 *           which refreshes it when needed) and CLOUDFLARE_ACCOUNT_ID.
 * [OUTPUT]: A new Git-integrated Pages project, optionally with the
 *           custom domain moved to it, plus a status report.
 * [BOUND]:  The old project is NEVER deleted by this script — it stays as
 *           a rollback target until a human removes it. Every destructive
 *           step (detaching the domain) is reversible: re-attaching the
 *           domain to the old project restores the previous state.
 *
 * Steps are separate subcommands so nothing is irreversible-by-accident:
 *
 *   pnpm setup-pages-git -- status            read-only report
 *   pnpm setup-pages-git -- create            create the Git project
 *   pnpm setup-pages-git -- migrate-domain    move apex + www over
 *   pnpm setup-pages-git -- verify             check the live site
 */

import { getCloudflareOAuthToken } from './lib/cloudflare-oauth';

const API_BASE = 'https://api.cloudflare.com/client/v4';
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID ?? 'e8fff1e331e1c60adb6a2c5d666283af';

/** The Direct Upload project that currently serves the site. */
const OLD_PROJECT = 'doublingtimecalculator';
/** The Git-integrated project that will take over. */
const NEW_PROJECT = 'doublingtimecalculator-web';

const REPO_OWNER = 'surfacex-dev';
const REPO_NAME = 'doublingtimecalculator';
const PRODUCTION_BRANCH = 'main';

const ROOT_DOMAIN = 'doublingtimecalculator.net';
const HOSTS = [ROOT_DOMAIN, `www.${ROOT_DOMAIN}`];

const POLL_INTERVAL_MS = 5_000;

interface Project {
  name: string;
  subdomain: string;
  domains: string[];
  source?: { type?: string; config?: Record<string, unknown> };
  build_config?: Record<string, unknown>;
  canonical_deployment?: { url?: string; id?: string };
}

interface Deployment {
  id: string;
  url: string;
  environment: string;
  latest_stage?: { name: string; status: string };
  deployment_trigger?: { type: string };
}

interface PageDomain {
  name: string;
  status: string;
}

let token = '';

async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await res.text();
  let payload: { success?: boolean; result?: T; errors?: { code?: number; message?: string }[] };
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(`Cloudflare API returned non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }

  if (!res.ok || payload.success === false) {
    const detail = (payload.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ');
    throw new Error(`Cloudflare API ${method} ${path} failed (HTTP ${res.status}): ${detail || 'unknown error'}`);
  }

  return payload.result as T;
}

const projectsPath = `/accounts/${ACCOUNT_ID}/pages/projects`;

async function listProjects(): Promise<Project[]> {
  return api<Project[]>(`${projectsPath}?per_page=10`);
}

async function getProject(name: string): Promise<Project | null> {
  try {
    return await api<Project>(`${projectsPath}/${name}`);
  } catch {
    return null;
  }
}

async function listDeployments(name: string): Promise<Deployment[]> {
  return api<Deployment[]>(`${projectsPath}/${name}/deployments`);
}

async function listDomains(name: string): Promise<PageDomain[]> {
  return api<PageDomain[]>(`${projectsPath}/${name}/domains`);
}

/**
 * Wait until the project's production deployment reports a terminal state.
 * Returns the deployment, or null when the wait window runs out.
 */
async function waitForProductionBuild(
  name: string,
  timeoutSeconds: number,
): Promise<Deployment | null> {
  const deadline = Date.now() + timeoutSeconds * 1_000;

  while (Date.now() < deadline) {
    const deployments = await listDeployments(name);
    const latest = deployments.find((d) => d.environment === 'production');
    const status = latest?.latest_stage?.status;

    if (status === 'success' || status === 'failure') return latest ?? null;

    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  return null;
}

// ─── status ────────────────────────────────────────────────────────────────

async function showStatus(): Promise<void> {
  const projects = await listProjects();
  console.log('\n📦 Pages projects in this account:\n');
  for (const p of projects) {
    const source = p.source?.type ?? 'direct-upload';
    const repo = p.source?.config?.repo_name
      ? `${p.source.config.owner ?? '?'}/${p.source.config.repo_name}`
      : '—';
    console.log(`   ${p.name}`);
    console.log(`      source    : ${source}${source === 'github' ? ` (${repo})` : ''}`);
    console.log(`      subdomain : ${p.subdomain}`);
    console.log(`      domains   : ${(p.domains ?? []).join(', ') || '—'}`);
  }

  const target = projects.find((p) => p.name === NEW_PROJECT);
  if (!target) {
    console.log(`\n⚠️  ${NEW_PROJECT} does not exist yet — run "pnpm setup-pages-git -- create".\n`);
    return;
  }

  console.log(`\n🔁 Latest deployments for ${NEW_PROJECT}:\n`);
  const deployments = await listDeployments(NEW_PROJECT);
  for (const d of deployments.slice(0, 5)) {
    console.log(
      `   ${d.environment.padEnd(12)} ${d.latest_stage?.status ?? '?'} ${d.latest_stage?.name ?? ''} ` +
        `${d.deployment_trigger?.type ?? ''} ${d.url}`,
    );
  }
  console.log('');
}

// ─── create ────────────────────────────────────────────────────────────────

async function createProject(): Promise<void> {
  const existing = await getProject(NEW_PROJECT);
  if (existing) {
    console.log(`ℹ️  ${NEW_PROJECT} already exists (source: ${existing.source?.type ?? 'direct-upload'}).`);
    if (existing.source?.type === 'github') {
      console.log('   Nothing to do — run "pnpm setup-pages-git -- migrate-domain" next.');
      return;
    }
    console.log('   It has no Git source — delete it in the dashboard first, then re-run.');
    return;
  }

  console.log(`\n🚀 Creating the Git-integrated project "${NEW_PROJECT}"…\n`);

  await api<Project>(projectsPath, {
    method: 'POST',
    body: {
      name: NEW_PROJECT,
      production_branch: PRODUCTION_BRANCH,
      source: {
        type: 'github',
        config: {
          owner: REPO_OWNER,
          repo_name: REPO_NAME,
          production_branch: PRODUCTION_BRANCH,
          pr_comments_enabled: false,
          deployments_enabled: true,
          production_deployments_enabled: true,
          preview_deployment_setting: 'all',
          preview_branch_includes: ['*'],
          path_includes: ['*'],
        },
      },
      build_config: {
        build_command: 'pnpm build',
        destination_dir: 'dist',
        root_dir: '',
        node_version: '22',
      },
    },
  });

  console.log(`✅ Created ${NEW_PROJECT}. Cloudflare will run the first build now.`);
  console.log('   Watch it: Workers & Pages → ' + NEW_PROJECT + ' → Deployments');
  console.log('   Or re-run "pnpm setup-pages-git -- status" in a minute.\n');
}

// ─── migrate-domain ────────────────────────────────────────────────────────

async function migrateDomain(): Promise<void> {
  const target = await getProject(NEW_PROJECT);
  if (!target) {
    console.error(`❌ ${NEW_PROJECT} does not exist. Run "pnpm setup-pages-git -- create" first.`);
    process.exit(1);
  }

  const oldDomains = await listDomains(OLD_PROJECT);
  const newDomains = await listDomains(NEW_PROJECT);
  const oldHas = new Set(oldDomains.map((d) => d.name));
  const newHas = new Set(newDomains.map((d) => d.name));

  console.log('\n🌍 Moving the custom domain\n');
  console.log(`   old project : ${OLD_PROJECT} (${[...oldHas].join(', ') || '—'})`);
  console.log(`   new project : ${NEW_PROJECT} (${[...newHas].join(', ') || '—'})\n`);

  // 1. Detach from the old project first — a domain can only belong to one
  //    Pages project, and the new one refuses to claim a bound domain.
  for (const host of HOSTS) {
    if (!oldHas.has(host)) {
      console.log(`ℹ️  ${host} is not attached to ${OLD_PROJECT}`);
      continue;
    }
    await api<void>(`${projectsPath}/${OLD_PROJECT}/domains/${host}`, { method: 'DELETE' });
    console.log(`✅ Detached ${host} from ${OLD_PROJECT}`);
  }

  // 2. Attach to the new project. Cloudflare rewrites the zone's CNAME
  //    itself because the zone lives in this same account.
  for (const host of HOSTS) {
    if (newHas.has(host)) {
      console.log(`ℹ️  ${host} is already attached to ${NEW_PROJECT}`);
      continue;
    }
    try {
      await api<PageDomain>(`${projectsPath}/${NEW_PROJECT}/domains`, {
        method: 'POST',
        body: { name: host },
      });
      console.log(`✅ Attached ${host} to ${NEW_PROJECT} (Cloudflare updates the CNAME)`);
    } catch (error) {
      console.error(`❌ Could not attach ${host}: ${error instanceof Error ? error.message : error}`);
      console.error(`   The old project still exists — re-attach the domain there to roll back.`);
      process.exit(1);
    }
  }

  console.log('\n📋 Status (certificates issue in a minute or two):\n');
  for (const d of await listDomains(NEW_PROJECT)) {
    console.log(`   ${d.name}: ${d.status}`);
  }
  console.log('');
}

// ─── verify ────────────────────────────────────────────────────────────────

async function verify(): Promise<void> {
  console.log('\n🔍 Checking the live site\n');
  const paths = [
    '/',
    '/guides/doubling-time-formula/',
    '/downloads/doubling-time-cheat-sheet.pdf',
    '/robots.txt',
    '/sitemap-index.xml',
    '/llms.txt',
    '/ads.txt',
    '/.well-known/doublingtimecalculator-deploy.txt',
  ];

  // Cloudflare may hand the new project a suffixed subdomain
  // (e.g. "doublingtimecalculator-web-4k2.pages.dev"), so read the real
  // one instead of assuming "<name>.pages.dev".
  const project = await getProject(NEW_PROJECT);
  const origins = [`https://${ROOT_DOMAIN}`];
  if (project?.subdomain) origins.push(`https://${project.subdomain}`);
  origins.push(`https://${NEW_PROJECT}.pages.dev`);

  for (const origin of origins) {
    console.log(`   ${origin}`);
    for (const path of paths) {
      try {
        const res = await fetch(origin + path, { redirect: 'manual' });
        console.log(`      ${String(res.status).padEnd(4)} ${path}`);
      } catch (error) {
        console.log(`      ERR  ${path} — ${error instanceof Error ? error.message : error}`);
      }
    }
  }
  console.log('');
}

// ─── wait ──────────────────────────────────────────────────────────────────

async function waitForBuild(): Promise<void> {
  const timeoutSeconds = Number(process.env.WAIT_SECONDS ?? 900);
  console.log(`\n⏳ Waiting for the first production build of ${NEW_PROJECT}…\n`);

  const deployment = await waitForProductionBuild(NEW_PROJECT, timeoutSeconds);

  if (!deployment) {
    console.error(`❌ No completed build after ${timeoutSeconds}s.`);
    console.error('   Check the build log in the dashboard, then re-run this command.');
    process.exit(1);
  }

  const status = deployment.latest_stage?.status;
  if (status === 'success') {
    console.log(`✅ Build succeeded: ${deployment.url}\n`);
    return;
  }

  console.error(`❌ Build failed (${status}): ${deployment.url}\n`);
  console.error('   Open the build log in the dashboard for the error.');
  process.exit(1);
}

// ─── entry ─────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const command = process.argv.slice(2).filter((a) => a !== '--')[0] ?? 'status';

  token = await getCloudflareOAuthToken();

  switch (command) {
    case 'create':
      await createProject();
      break;
    case 'migrate-domain':
      await migrateDomain();
      break;
    case 'verify':
      await verify();
      break;
    case 'wait':
      await waitForBuild();
      break;
    case 'status':
      await showStatus();
      break;
    default:
      console.error(
        `Unknown command "${command}". Use: status | create | wait | migrate-domain | verify`,
      );
      process.exit(1);
  }
}

main().catch((error) => {
  console.error(`\n❌ ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
