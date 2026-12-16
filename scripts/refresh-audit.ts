/**
 * refresh-audit.ts
 *
 * Deterministic content-freshness audit — the engine behind the
 * `auto-content` GitHub Actions workflow. No LLM, no network, no file
 * mutations: it only reports. The workflow turns the report into a draft
 * PR / issue for the maintainer; fixing content stays a human decision.
 *
 * Rules (thresholds live in src/lib/content-utils.ts — the same source
 * that drives the on-page outdated banner, so the audit and the page can
 * never disagree):
 *   - Articles in a stale category (`scenarios`) whose last touch is older
 *     than STALE_AFTER_DAYS → P1. Those pages quote real-world figures
 *     (inflation, debt APR, population growth) that drift.
 *   - Any article whose frontmatter carries no parsable date → P1. The
 *     content schema requires `date`, so an unparsable one is a content bug
 *     that silently freezes the article's position in every date sort.
 *   - Articles that declare a `lastModified` EARLIER than their `date` →
 *     P1. That combination is always a typo, and it makes the "last
 *     updated" line on the page lie.
 *
 * Deliberately NOT audited here:
 *   - The arithmetic itself. `pnpm check-numbers` recomputes every figure
 *     from src/lib/doubling.ts and is the authority on numeric drift.
 *   - Rule-of-72 style pages: timeless mathematics, nothing to re-verify.
 *
 * Output: markdown report to stdout (+ $GITHUB_STEP_SUMMARY when set).
 * Always exits 0 — this is a report, not a gate.
 *
 * Usage: pnpm refresh-audit
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { todayIso } from './lib/today';
import { STALE_AFTER_DAYS, STALE_CATEGORIES } from '~/lib/content-utils';
import { walkFiles } from './lib/walk';

const ROOT = process.cwd();
const BASE = path.resolve(ROOT, 'src/content/wiki');

const DAY = 24 * 60 * 60 * 1000;

interface Item {
  priority: 'P0' | 'P1';
  file: string;
  category: string;
  /** Days since last touch; null for items that have no date to measure. */
  days: number | null;
  reason: string;
}

/** Pull a frontmatter value as a raw string (quote-tolerant). */
function fmValue(fm: string, key: string): string | undefined {
  const m = fm.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  const raw = m?.[1]?.trim().replace(/^['"]|['"]$/g, '');
  return raw || undefined;
}

const files = walkFiles(BASE, { exts: ['.mdx'] });
const items: Item[] = [];
const now = Date.now();

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const fm = src.split('---')[1] ?? '';
  if (/^draft:\s*true\s*$/m.test(fm)) continue; // drafts never published
  const category = fmValue(fm, 'category') ?? '';
  const dateStr = fmValue(fm, 'date');
  const lmStr = fmValue(fm, 'lastModified');
  const rel = path.relative(ROOT, file).split(path.sep).join('/');

  if (!dateStr) {
    items.push({
      priority: 'P1',
      file: rel,
      category,
      days: null,
      reason: 'no `date` in frontmatter — the article cannot be date-sorted',
    });
    continue;
  }

  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) {
    items.push({
      priority: 'P1',
      file: rel,
      category,
      days: null,
      reason: `\`date: ${dateStr}\` is not a parsable date`,
    });
    continue;
  }

  if (lmStr) {
    const lm = new Date(lmStr);
    if (Number.isNaN(lm.getTime())) {
      items.push({
        priority: 'P1',
        file: rel,
        category,
        days: null,
        reason: `\`lastModified: ${lmStr}\` is not a parsable date`,
      });
    } else if (lm.getTime() < date.getTime()) {
      items.push({
        priority: 'P1',
        file: rel,
        category,
        days: null,
        reason: `lastModified (${lmStr}) is earlier than date (${dateStr}) — the "last updated" line would lie`,
      });
    }
  }

  const ref = lmStr ? new Date(lmStr) : date;
  if (Number.isNaN(ref.getTime())) continue;
  const days = Math.floor((now - ref.getTime()) / DAY);

  if (STALE_CATEGORIES.includes(category) && days >= STALE_AFTER_DAYS) {
    items.push({
      priority: 'P1',
      file: rel,
      category,
      days,
      reason: `stale ${days}d (> ${STALE_AFTER_DAYS}d) — scenario figures may no longer describe the world`,
    });
  }
}

items.sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity));

const today = todayIso();
const lines: string[] = [];
lines.push(`## Content freshness audit (${today})`);
lines.push('');
if (items.length === 0) {
  lines.push(`✅ Nothing stale. ${files.length} articles scanned.`);
} else {
  lines.push(`${items.length} item(s) need attention (${files.length} articles scanned):`);
  lines.push('');
  lines.push('| Priority | Article | Category | Age | Why |');
  lines.push('|---|---|---|---|---|');
  for (const it of items) {
    lines.push(`| ${it.priority} | \`${it.file}\` | ${it.category} | ${it.days === null ? '—' : `${it.days}d`} | ${it.reason} |`);
  }
  lines.push('');
  lines.push('**Suggested actions**');
  lines.push(
    '- Scenario pages: re-check the real-world figures (inflation, APR, growth rates), then bump `lastModified`.',
  );
  lines.push('- Numbers: run `pnpm check-numbers` — it recomputes every figure from `src/lib/doubling.ts`.');
  lines.push('- Missing/odd dates: fix the frontmatter; the page and the sitemap both read `date`.');
}

const report = lines.join('\n');
console.log('\n' + report + '\n');

const summaryPath = process.env.GITHUB_STEP_SUMMARY;
if (summaryPath) {
  fs.appendFileSync(summaryPath, report + '\n', 'utf8');
}
