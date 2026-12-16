# Contributing to Doubling Time Calculator

Thanks for your interest in improving doublingtimecalculator.net! This guide covers the basics.

## Prerequisites

- Node.js 22+ (check `.nvmrc` — pnpm 11 requires Node ≥22.13)
- pnpm 11+ (`npm install -g pnpm` or use [corepack](https://nodejs.org/api/corepack.html))
- Git

## Setup

```bash
git clone https://github.com/surfacex-dev/doublingtimecalculator.git
cd doublingtimecalculator
pnpm install
pnpm dev          # → http://localhost:4321
```

## Development workflow

1. **Create a branch** off `main`:
   ```bash
   git checkout -b feat/your-feature
   ```
2. **Make your changes.** See [AGENTS.md](./AGENTS.md) for the engineering contract —
   especially the single-module rule and the Astro 7 Content Layer quirks.
3. **Verify before committing:**
   ```bash
   pnpm lint            # ESLint
   pnpm check           # astro check (0 errors required)
   pnpm check-content   # content lint
   pnpm check-numbers   # re-derives every table number from src/lib/doubling.ts
   pnpm build           # must succeed
   ```
   If you changed any formula, `pnpm check-numbers` failing means either the
   content or the module is wrong — do not adjust the expected values to make
   it pass.
4. **Commit** with a clear message:
   ```bash
   git commit -m "feat: add a rate lookup table"
   ```
   Suggested prefixes: `feat:` (new feature), `fix:` (bug fix), `docs:` (documentation),
   `refactor:` (no behavior change), `chore:` (tooling).
5. **Push and open a PR** against `main`.

## Architecture overview

Read [AGENTS.md](./AGENTS.md) for the full engineering contract. The short version:

```
Code layer    (src/pages, src/components, src/lib)          — shared by every page
Config layer  (src/config, src/i18n/routing.ts, globals.css) — site-wide settings
Content layer (src/content/wiki, src/locales)                — the MDX corpus and UI copy
```

**One question decides where a change belongs:** is this a number? If so, it comes
from `src/lib/doubling.ts` and nowhere else. A page that hardcodes a doubling time
is a bug even when the number is currently right.

## Code style

- **TypeScript strict mode** — no `any` without justification.
- **Pure Astro components** — do not introduce React/Vue/Svelte runtime.
- **CSS variables for theming** — never hardcode hex colors in components; use
  `var(--brand)`.
- **JSON-driven UI text** — all user-facing strings come from `src/locales/en.json`,
  not hardcoded in components.
- **Prettier + ESLint** — run `pnpm format` to auto-format.

## Reporting bugs

Open an issue on [the tracker](https://github.com/surfacex-dev/doublingtimecalculator/issues).
Include:

- Steps to reproduce
- Expected vs actual behavior
- The rate, compounding model and inflation you entered
- The commit SHA

If you believe a *number* is wrong, say so explicitly — that is the highest-value
bug report this site can get, and the fix starts with `src/lib/doubling.ts`.

## Suggesting features

Open a feature request issue. Explain the use case — what are you trying to compute
or understand that the tool does not support today?

## License

By contributing, you agree that your contributions will be licensed under the
[MIT License](./LICENSE).
