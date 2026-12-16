# Doubling Time Calculator

[![CI](https://github.com/surfacex-dev/doublingtimecalculator/actions/workflows/ci.yml/badge.svg)](https://github.com/surfacex-dev/doublingtimecalculator/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> The exact doubling-time formula, Rule of 72, Rule of 70 and Rule of 69.3 side by side — with the error of each shortcut, inflation-adjusted results, and a printable cheat sheet.

**doublingtimecalculator.net** — a static Astro 7 site where every number on
every page comes from one shared calculation module (`src/lib/doubling.ts`).
No page recomputes a formula independently, so the same rate never answers
differently in two places.

🌐 **Live site** → https://doublingtimecalculator.net
📄 **Cheat sheet (PDF)** → https://doublingtimecalculator.net/cheat-sheet/
🔢 **Methodology** → https://doublingtimecalculator.net/guides/methodology/

The calculation module is public. If you think a number on the site is wrong,
[read the source](https://github.com/surfacex-dev/doublingtimecalculator/blob/main/src/lib/doubling.ts)
and check it against your own spreadsheet.

---

## What it does

- **Exact doubling time** — `ln(2) / ln(1 + r)` for discrete compounding,
  `ln(2) / r` for continuous. Years, always.
- **Shortcut family** — Rule of 72, 70 and 69.3 next to the exact answer,
  with the signed error in years *and* in percent.
- **APR semantics** — you enter a nominal annual rate and how many times a
  year it is credited; the effective annual rate is shown alongside.
  `8%` credited monthly is `8.30%` effective, and the UI says so.
- **Inflation-adjusted result** — the real (post-inflation) doubling time:

  ```
  t = ln(2) / (m·ln(1 + r/m) − ln(1 + i))
  ```

  where `m` is credits per year and `i` is the inflation rate. The nominal
  balance is deflated directly — running Fisher first and then splitting the
  period overstates the answer by ~4% at monthly compounding.
- **Step-by-step derivation** — the current result, shown as the arithmetic
  that produced it.
- **Share, compare, export** — copy a link that restores the full input
  state, save scenarios side by side, export any table as CSV.
- **Printable cheat sheet** — a 3-page A4 PDF generated from the same module,
  so the download and the site can never disagree.
- **Embeddable widget** — `/embed/` produces a snippet that drops the
  calculator into any site, with configurable rate, model and theme.

## Content

29 MDX pages (~19.9k words) across four collections:

| Collection | What lives there |
| --- | --- |
| `guides/` | Formulas, accuracy of the shortcuts, the Rule-of-72 family, discrete vs continuous, nominal vs real, methodology, plus a page written for students (AP Calculus, AP Human Geography, biology, economics) |
| `rules/` | Rule of 72, 70, 69.3, 114, 144 and the 72-vs-70 comparison |
| `scenarios/` | Inflation and halving, debt doubling, fee drag, FIRE doublings, salary doubling, population doubling |
| `tools/` | The calculators: doubling time, required rate, real doubling, doubling sequence, rate lookup table, Rule of 72 calculator |

Eight legal pages live alongside them (privacy, cookies, terms, disclaimer,
advertising disclosure, copyright, about, contact).

## Quick start

```bash
git clone https://github.com/surfacex-dev/doublingtimecalculator.git
cd doublingtimecalculator
pnpm install
pnpm dev          # http://localhost:4321
```

Requires Node ≥ 22.13 and pnpm 11 (see `.nvmrc`).

## Quality gates

Every gate below runs in CI (`.github/actions/gates`) and can fail the build.

| Command | What it protects |
| --- | --- |
| `pnpm lint` | ESLint across the repo |
| `pnpm typecheck` | `astro check` — 0 errors, 0 warnings |
| `pnpm test` | 19 Vitest suites / 237 tests |
| `pnpm check-config` | nav ↔ locale JSON ↔ content dirs agree; domain matches `wrangler.toml` |
| `pnpm check-numbers` | **re-derives all 537 table cells in the MDX corpus from the shared module** and fails on any drift |
| `pnpm build` | 105 static pages + Pagefind index + PDF cheat sheet |
| `pnpm check-content` | frontmatter shape, description length, H1/alt/slashes |
| `pnpm check-links` | every internal link in the built output resolves (4,573 links) |
| `pnpm check-i18n --strict-ui` | UI key coverage across locales |

`pnpm check-numbers` is the one that matters most: it is what keeps a table
from quietly disagreeing with the calculator. `pnpm check-sitemap` is a
pre-deploy gate (it fetches every sitemap URL over HTTP, so it needs a
running preview server).

## Project layout

```
src/
  lib/doubling.ts          the single calculation module — every number on the site
  lib/scenarios.ts         saved-scenario storage (localStorage)
  components/calculator/   the calculator widget (also embedded via /embed/)
  components/home/         the homepage
  content/wiki/en/         the 29 MDX pages
  config/site.ts           site metadata (name, domain, legal notice)
  config/legal.ts          the legal-page registry
  pages/                   routes, legal pages, /cheat-sheet/, /embed/
scripts/
  gen-cheat-sheet.ts       builds the PDF from src/lib/doubling.ts
  check-numbers.ts         the numeric audit
tests/                     19 Vitest suites
```

## Deployment

Static output → Cloudflare Pages. `wrangler.toml` holds the build-time
environment (`SITE_URL` and the AdSense slots). The site renders **zero ads
and zero analytics scripts until those values are filled in**.

```bash
pnpm build
npx wrangler pages deploy dist
```

## Agent skills

Content-production skills ship in the repo under `.agent/skills/` — an AI
assistant (Claude Code, Codex, Cursor, …) loads them automatically:

| Skill | What it does |
| --- | --- |
| `anvil-find-keywords` | Mine candidate keywords across 9 channels → SERP + intent checks → scored decisions written to a review-dated pipeline table |
| `anvil-new-article` | Turn any source material (notes, transcript, raw data) into a spec-compliant MDX page, including a video-to-guide path |
| `anvil-batch-articles` | A keyword list → a batch of new pages, classified by intent and scaffolded automatically |
| `anvil-update-codes` | Add or expire codes and keep the affected page and its locales in sync |
| `anvil-refresh` | Freshness audit → a prioritised "what to update next" list |
| `anvil-adsense-audit` | Pre-approval AdSense audit against a 22-item policy checklist, with evidence for the items already satisfied |

## Origins

This project started as a fork of [AnvilWiki](https://github.com/PNGTRID/AnvilWiki),
a game-wiki template by Ruiqin Yuan / PNG 部落, and was rebuilt into a
single-purpose calculator site. The template's original copyright notice is
retained in [LICENSE](LICENSE) as the MIT license requires; the Astro content
pipeline, Pagefind setup, Cloudflare Pages configuration and quality-gate
plumbing come from there.

## License

MIT — see [LICENSE](LICENSE).
