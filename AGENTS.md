# AGENTS.md

Workspace instructions for AI agents working on **doublingtimecalculator.net**.

## Repository Purpose

**doublingtimecalculator.net** is a static **Astro 7** site (Cloudflare Pages) whose entire
premise is one promise:

> **Every number on every page comes from one shared calculation module**
> (`src/lib/doubling.ts`). No page recomputes a formula independently.

The site is a doubling-time calculator plus the explanatory content around it — the Rule of 72
family, the exact formula, scenario pages, and a printable cheat sheet. It is **not** a
multi-site template and **not** a generic content platform. Do not add features that belong to
either of those.

**Status (as of 2026-12-18)**: v0.1.0 — first public release. 30 MDX content pages
(~20k words), 8 legal pages, 1 calculator widget (+ an embeddable variant), a 3-page PDF
cheat sheet, and a numeric audit that re-derives all 537 table cells plus every registered prose/FAQ
number from the shared math.

## Read These First

- `README.md` — what the site is, the content map, the quality gates, deployment.
- `src/lib/doubling.ts` — **the** calculation module. If you change a formula, change it here
  and nowhere else.
- `docs/content-format.md` — the MDX authoring contract (frontmatter fields, body rules).

## Architecture

```
Code layer    (src/pages, src/components, src/lib)     — shared by every page
Config layer  (src/config, src/i18n/routing.ts, public/) — site-wide settings
Content layer (src/content/wiki, src/locales)          — the MDX corpus and UI copy
```

- Changing content must not touch framework code.
- The framework layer has **zero** site-specific strings in it — UI copy lives in
  `src/locales/en.json`.

### The single-module rule (the most important constraint here)

| Need                                     | Do this                                          | Never this                                  |
| ---------------------------------------- | ------------------------------------------------ | ------------------------------------------- |
| A doubling time, an error %, a threshold | `import … from '~/lib/doubling'`                 | Re-deriving `ln(2)/ln(1+r)` in a page      |
| A table of numbers in MDX                | Write the numbers, then let `pnpm check-numbers` verify them | Hand-computing and hoping |
| A calculated number in prose or an FAQ   | Register it in `scripts/lib/numeric-claims.ts` | Leaving it to drift unseen |
| The PDF cheat sheet                      | `scripts/gen-cheat-sheet.ts` imports the module  | Copy-pasting numbers into a PDF script     |

`pnpm check-numbers` re-derives every numeric cell in every MDX table AND every calculated number
registered in prose/FAQ (`scripts/lib/numeric-claims.ts`), and fails the build on any disagreement.
It is the only thing standing between a refactor and a silently wrong number on the site —
**never remove it, and never bypass it**.

## Engineering Constraints

1. **UI copy lives in JSON** (`src/locales/en.json`). No hardcoded strings in components.
2. **Category keys stay consistent in three places**: `src/config/navigation.ts`'s
   `NAVIGATION_CONFIG[].key` = `en.json`'s `nav.<key>` = the directory name under
   `src/content/wiki/en/`. A category needs at least one article before it joins navigation —
   an empty list page is thin content and auto-noindexes.
3. **Article bodies start at H2** — never write an H1; `ArticlePage` renders the H1 from
   frontmatter `title`.
4. **Internal links end with `/`** — the site is `trailingSlash: 'always'` (Cloudflare Pages
   serves directory builds that way). A link to `/guides/x` 308s to `/guides/x/` on every hit.
5. **og:image / twitter:image are absolute** (`${SITE_URL}/…`).
6. **Ad slots are env-gated** — `PUBLIC_ADSENSE_CLIENT` and each `PUBLIC_ADSENSE_SLOT_*` empty
   means the component renders nothing. Never hardcode a slot ID.
7. **The domain comes from `SITE_URL`** — never hardcode a domain in code. It must include the
   `https://` protocol (Astro validates `site:` as a URL; a bare domain fails the build).
8. **No emoji in UI** — icons are `lucide:` via `astro-icon`.
9. **Comments are env-gated** — `Comments.astro` renders nothing unless
   `PUBLIC_GISCUS_REPO` / `_REPO_ID` / `_CATEGORY` / `_CATEGORY_ID` are all set.
10. **`wrangler.toml` owns the Cloudflare Pages env** — while the file exists, the dashboard's
    Environment-variables UI is ignored. Every build-time env var must be declared in its
    `[vars]` block. See `docs/deployment.md`.
11. **Never fabricate a number.** Every figure on this site is computed. If a figure cannot be
    derived, it does not belong on the page.
12. **Full-repo consistency scans.** Any change to copy, config, versioning, or docs must be
    applied across every surface it appears in — locale JSON, README, docs, AGENTS, CHANGELOG.
    Grep the old string before committing.

## Commands

```bash
pnpm install
pnpm dev              # dev server, http://localhost:4321
pnpm build            # schema validation runs here; postbuild indexes Pagefind
pnpm check            # astro check — 0 errors expected
pnpm lint             # ESLint
pnpm test             # Vitest — 21 suites (affiliates, agents-consistency, changelog, ci-gates, consent, content-links, content-utils, covers, doubling, i18n-smoke, indexnow, pages-dev-redirect, prose-numbers, routing-flags, scenarios, search-index, seo, tags, today, url, versions)
pnpm check-config     # nav/locale consistency across the three surfaces
pnpm check-numbers    # re-derive every table cell + registered prose/FAQ number (scripts/lib/numeric-claims.ts)
pnpm check-content    # content lint (no H1, heading levels, alt text, trailing-slash links, ≥3 internal links)
pnpm check-links      # audit internal links in dist/ (run after build)
pnpm check-sitemap    # verify every sitemap URL returns 200 (needs a running server)
pnpm check-i18n       # translation coverage report (--strict-ui gates missing UI keys)
pnpm check-versions   # version consistency across the release surfaces
pnpm gen-cheat-sheet  # regenerate public/downloads/doubling-time-cheat-sheet.pdf from the shared module
pnpm new-post         # interactive MDX article scaffold
pnpm bulk-new-posts   # batch-scaffold draft MDX from a new-posts.csv keyword list
pnpm gen-covers       # generate 1200×675 og:image covers from titles
pnpm gen-assets       # regenerate favicon set + hero.webp + manifest theme_color
pnpm init-indexnow-key # create/reuse the stable public .indexnow-key
pnpm submit-indexnow  # manual IndexNow submission
pnpm refresh-audit    # freshness report over the content corpus
```

## Content Authoring

1. **Read before writing**: `docs/content-format.md`, the Zod schema in `src/content.config.ts`
   (invalid frontmatter fails `pnpm build`), `src/config/navigation.ts`, and one existing article
   of the same category.
2. **Hard frontmatter rules**: `title` ≤ 80 chars; `description` 40–165 chars; `summary` is a
   40–60 word direct answer (schema cap 400 chars); `tags` reuse the existing vocabulary;
   unfinished work gets `draft: true`.
3. **Body link rules**: internal links end with `/`; aim for ≥3 internal links per article.
4. **Every number must survive `pnpm check-numbers`.** For a new table, teach the audit to re-derive
   it in `scripts/check-numbers.ts`. For a calculated number in body copy or an FAQ answer, register
   it in `scripts/lib/numeric-claims.ts` (verbatim sentence + expect tokens) in the same change —
   the table audit cannot see prose, which is how wrong FAQ numbers once shipped. Inline math in
   `doubling.ts` is the single source; the audit re-derives independently so a module edit cannot
   silently bless a wrong figure.
5. **Verify, don't trust yourself**: `pnpm check-content && pnpm check-numbers && pnpm build`.
   All green means done.
6. **Slash-command skills** live in `.agent/skills/` (Agent Skills open standard):
   `dtc-new-article` (one page from source material, with fact and copyright red lines,
   mandatory `draft: true`), `dtc-batch-articles` (a keyword list → a batch of pages),
   `dtc-refresh` (freshness audit), `dtc-adsense-audit` (item-by-item AdSense
   pre-application audit). Agents that support the standard discover them automatically;
   this section is the zero-install fallback.

## Ads: Google AdSense

Three positions (sticky / sidebar / in-content), each an `<AdSenseSlot position="…">`
component that reads its `PUBLIC_ADSENSE_SLOT_*` env var and renders nothing when empty. The
loader is injected by `BaseLayout.astro` only when `PUBLIC_ADSENSE_CLIENT` has a value. AdSense
is the only ad network on this site. See `docs/ads.md` for the go-live checklist.

Because AdSense's terms require it, the privacy policy carries the mandatory third-party
cookie disclosure verbatim, and the footer exposes a **Privacy choices** control that lets a
visitor withdraw consent (`CONSENT_STORAGE_KEY` in `src/lib/shared-ui.ts`).

## Decisions to Confirm with User Before Deviating

- Adding a JS framework runtime (React/Vue/Svelte islands).
- Switching Cloudflare Pages → Workers.
- Changing the license from MIT.
- Changing the calculation formulas in `src/lib/doubling.ts` — the site's claims depend on them.
- Adding a second ad network.

## Astro Content Layer Gotchas (verified by debugging)

1. **`entry.id` includes `.mdx`, but `getEntry()` does NOT want it.** `getCollection()` returns
   ids like `en/rules/rule-of-72.mdx`; `getEntry('wiki', 'en/rules/rule-of-72.mdx')` returns
   `null`. `src/lib/content-utils.ts`'s `parseEntryId` strips the extension.
2. **`entry.render()` does not exist in the Content Layer API.** Use
   `import { render } from 'astro:content'; const { Content } = await render(entry);`.
3. **`getStaticPaths()` is compiled to its own module** — top-level `const` in the `.astro` file
   are NOT visible inside it. Inline all data inside the function body.
4. **`Astro.params.slug` (not `Astro.props.slug`) is how you read rest params.**
5. **`src/content/<locale>/` triggers legacy auto-collection.** Content lives under a named
   collection dir (`src/content/wiki/<locale>/`) with
   `glob({ base: './src/content/wiki' })`.
6. **`prefixDefaultLocale: false` means `/` is the English homepage.** Do not redirect `/` to
   `/en/`. English content routes are at `src/pages/[...slug].astro`; other locales at
   `src/pages/[locale]/[...slug].astro`.
