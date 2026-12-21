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

### 1. Domain and contact (done)
The site is live at `https://doublingtimecalculator.net` on Cloudflare Pages, with the root
CNAME configured. `support@doublingtimecalculator.net` is a real monitored mailbox forwarding
to `zwjsoft@gmail.com` (the "placeholder" note in `src/config/site.ts` is stale — the address
is reachable). Canonical URLs, sitemap, `llms.txt`, IndexNow and the GitHub CI/Deploy pipeline
all target the live domain.

### 2. Search-console and indexation
- Google Search Console is receiving impressions for the live domain; submit the sitemap there
  and in Bing Webmaster Tools if the latter is not yet verified.
- Keep the IndexNow key stable — rotating it silently breaks instant indexing.
- `/embed/` is the link-acquisition engine: each embedded widget carries an attribution
  backlink, and `/about/` plus `/llms.txt` publish a canonical citation for editors and
  AI assistants.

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
