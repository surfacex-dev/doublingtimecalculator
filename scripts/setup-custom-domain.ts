/**
 * Attach the custom domain to the Cloudflare Pages project and make sure
 * the DNS records exist.
 *
 * [WHY]:    A Pages custom domain needs two things: the domain must be
 *           registered on the Pages project, and the zone must point at it
 *           (a CNAME to <project>.pages.dev). Cloudflare auto-creates the
 *           CNAME only when the API call carries DNS write permission —
 *           which the wrangler OAuth token does NOT have. Without this
 *           script, the domain sits in `pending` forever with no clue why.
 *           This script does both steps and reports exactly what it did.
 * [INPUT]:  CLOUDFLARE_API_TOKEN (a token with Pages:Edit + DNS:Edit on
 *           the zone) and CLOUDFLARE_ACCOUNT_ID.
 * [OUTPUT]: The custom domain registered, the CNAME records created, and
 *           a per-step status the caller can act on.
 * [BOUND]:  Does not touch the Pages project's build settings or env vars,
 *           and never deletes a DNS record — it only creates what is
 *           missing. A record that already points elsewhere is reported,
 *           not overwritten.
 */

import { apiRequest } from './lib/cloudflare-api';

interface ZoneInfo {
  id: string;
  name: string;
  status: string;
}

interface DnsRecord {
  id: string;
  type: string;
  name: string;
  content: string;
  proxied?: boolean;
}

interface PageDomain {
  name: string;
  status: string;
}

/** Pages serves the project under <project>.pages.dev. */
const PROJECT = 'doublingtimecalculator';
const PAGES_TARGET = `${PROJECT}.pages.dev`;
const ROOT_DOMAIN = 'doublingtimecalculator.net';
/** The apex domain is the canonical host; www is a convenience alias. */
const HOSTS = [ROOT_DOMAIN, `www.${ROOT_DOMAIN}`];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`\n❌ Missing ${name}.`);
    console.error('   This script needs a Cloudflare API token with:');
    console.error('     • Account → Cloudflare Pages → Edit');
    console.error('     • Zone → DNS → Edit   (on doublingtimecalculator.net)');
    console.error('   and the account id in CLOUDFLARE_ACCOUNT_ID.\n');
    process.exit(1);
  }
  return value;
}

async function main(): Promise<void> {
  const token = requireEnv('CLOUDFLARE_API_TOKEN');
  requireEnv('CLOUDFLARE_ACCOUNT_ID');
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID as string;

  console.log('\n🌍 Cloudflare Pages custom domain setup\n');

  // --- 1. Find the zone ---------------------------------------------------
  const zones = await apiRequest<ZoneInfo[]>(`/zones?name=${ROOT_DOMAIN}`, token);
  const zone = zones[0];
  if (!zone) {
    console.error(`❌ Zone ${ROOT_DOMAIN} not found in this account.`);
    process.exit(1);
  }
  console.log(`✅ Zone: ${zone.name} (${zone.id}, ${zone.status})`);

  // --- 2. Register the domain on the Pages project ------------------------
  const existingDomains = await apiRequest<PageDomain[]>(
    `/accounts/${accountId}/pages/projects/${PROJECT}/domains`,
    token,
  );
  const registered = new Set(existingDomains.map((d) => d.name));

  for (const host of HOSTS) {
    if (registered.has(host)) {
      console.log(`ℹ️  ${host} is already registered on the Pages project`);
      continue;
    }
    await apiRequest<PageDomain>(
      `/accounts/${accountId}/pages/projects/${PROJECT}/domains`,
      token,
      { method: 'POST', body: { name: host } },
    );
    console.log(`✅ Registered ${host} on the Pages project`);
  }

  // --- 3. Make sure the CNAME records exist -------------------------------
  // Reading the zone's records needs the same DNS:Edit permission as
  // creating them. A token that can create but not list would be odd, but
  // a read failure must not abort the run — the create attempt below is
  // the authoritative check, and a 403 there is the real error.
  const byName = new Map<string, DnsRecord>();
  try {
    const records = await apiRequest<DnsRecord[]>(
      `/zones/${zone.id}/dns_records?per_page=100`,
      token,
    );
    for (const r of records) {
      byName.set(`${r.type}:${r.name.toLowerCase()}`, r);
    }
  } catch {
    console.log('ℹ️  Could not list DNS records (no DNS read permission) — continuing');
  }

  for (const host of HOSTS) {
    const key = `CNAME:${host.toLowerCase()}`;
    const existing = byName.get(key);

    if (existing) {
      if (existing.content === PAGES_TARGET) {
        console.log(`✅ CNAME ${host} → ${PAGES_TARGET} (already correct)`);
      } else {
        console.log(`⚠️  CNAME ${host} already points at ${existing.content} — left untouched`);
        console.log(`   Delete or edit it in the dashboard if that is wrong.`);
      }
      continue;
    }

    await apiRequest<DnsRecord>(`/zones/${zone.id}/dns_records`, token, {
      method: 'POST',
      body: {
        type: 'CNAME',
        name: host,
        content: PAGES_TARGET,
        ttl: 1, // 1 = automatic (Cloudflare-managed)
        proxied: true,
      },
    });
    console.log(`✅ Created CNAME ${host} → ${PAGES_TARGET} (proxied)`);
  }

  // --- 4. Report ----------------------------------------------------------
  console.log('\n📋 Domain status:');
  const domains = await apiRequest<PageDomain[]>(
    `/accounts/${accountId}/pages/projects/${PROJECT}/domains`,
    token,
  );
  for (const d of domains) {
    console.log(`   ${d.name}: ${d.status}`);
  }
  console.log(
    '\n💡 Certificate issuance and DNS propagation take a few minutes.' +
      ' Re-run this script to watch the status change from pending to active.\n',
  );
}

main().catch((err) => {
  console.error(`\n❌ ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
