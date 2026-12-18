# Roadmap

> Where this site came from, where it is going, and what "done" means for each piece.
> Every version change is in [CHANGELOG](../CHANGELOG.md).

> **Current version: v0.1.0** (released 2026-12-16). Release history: [Releases](https://github.com/surfacex-dev/doublingtimecalculator/releases).

## Where it stands

**doublingtimecalculator.net** is a doubling-time calculator with the explanatory content
around it. The thesis is narrow and deliberate:

> One shared calculation module (`src/lib/doubling.ts`) produces every number on every page.

Everything below serves that thesis. A second calculator, a second formula, or a table typed by
hand would break it — which is why `pnpm check-numbers` re-derives all 537 table cells and every
registered prose number in the content corpus and fails the build on any disagreement.

## What shipped in v0.1.0

| Area | What it is |
| --- | --- |
| Calculator | Exact doubling time (discrete + continuous), Rule of 72 / 70 / 69.3 side by side with signed error, APR semantics, inflation-adjusted real doubling time, step-by-step derivation |
| Sharing | Shareable URLs, saved-scenario comparison (localStorage), CSV export |
| Content | 29 MDX pages (~19.9k words): the Rule-of-72 family, rate lookup tables, scenario pages, student-facing teaching pages |
| Legal | 8 complete pages (privacy, cookies, terms, disclaimer, advertising disclosure, copyright, about, contact) with a working "Privacy choices" consent control |
| Takeaway | A printable 3-page A4 cheat sheet generated from the same module |
| Trust | Source code public, CI gating the numeric audit |

## Next

Ordered by how much each one is worth, not by how hard it is.

### 1. Point the domain at Cloudflare Pages
The site is deployed and serving on `doublingtimecalculator.pages.dev`. The domain
`doublingtimecalculator.net` is registered, its NS records point at Cloudflare, and the mail
routing is live — `support@doublingtimecalculator.net` forwards to `zwjsoft@gmail.com`.

What is missing is one DNS record: a CNAME from the root domain to
`doublingtimecalculator.pages.dev`. Cloudflare Pages does not create it for the root domain,
so the custom domain sits at `pending` until it exists. Until then the canonical URLs, the
sitemap, `llms.txt`, the IndexNow submissions and the AdSense application all point at
nothing. **This blocks everything else.** Two clicks in the dashboard, or
`pnpm setup-domain` with a DNS-scoped API token — see `docs/deployment.md`.

Also required before AdSense review: a real, monitored contact mailbox (the current value is a
placeholder — see `src/config/site.ts`).

### 2. Search-console and indexation
- Submit the sitemap in Google Search Console and Bing Webmaster Tools.
- Verify the `PUBLIC_GSC_VERIFICATION` meta token in `wrangler.toml`.
- Keep the IndexNow key stable — rotating it silently breaks instant indexing.

### 3. Content depth on the pages that already exist
The four keyword pages built in v0.1.0 (`rule-of-72-family`, `doubling-time-by-rate`,
`rule-of-72-calculator`, `doubling-time-for-students`) are the highest-leverage entry points.
They should grow with worked examples and internal links, not with new pages.

### 4. Widen the scenario coverage
Population, bacteria, tumour volume, salaries, debt pay-off and inflation are all live angles
on the same formula. Each is one MDX page plus one calculator scenario.

### 5. Monetization
AdSense is wired but not enabled — the slots are env-gated and the publisher ID is still a
placeholder. Enable only after the domain is live and the privacy page's third-party cookie
disclosure is verified against the final ad configuration.

### 6. Optional: a second language
The i18n plumbing is in place and `pnpm check-i18n --strict-ui` gates UI key coverage, but the
site is currently English-only. A second locale is a content project, not a code project.

## Deliberately not planned

- **A second calculator.** One subject, one module, one formula family.
- **A content platform.** This is a calculator site with content, not a publishing system.
- **Interactive embeds beyond the calculator.** The `/embed/` widget exists; extending it into a
  general embeddable-content product is a different product.
