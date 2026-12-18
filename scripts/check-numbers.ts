/**
 * check-numbers.ts
 *
 * Numeric audit — verifies every numeric claim in the wiki content against
 * the formulas the site actually teaches. Two surfaces are checked:
 *
 *   A. Tables — every markdown table starting with a rate column ("3%"):
 *      1. "exact" columns  -> ln(mult) / ln(1 + r) (or ln(mult)/r continuous)
 *      2. "error" columns  -> shortcut - exact
 *      3. over/under direction words
 *      4. compound-growth columns ("population after N years")
 *      5. APR effective-yield / doubling columns
 *
 *   B. Prose — body paragraphs, blockquotes, code blocks and frontmatter FAQ
 *      answers, via the declarative registry in scripts/lib/numeric-claims.ts.
 *      This closes the gap that let wrong FAQ/body numbers ship even while
 *      every table was green (the fee-drag incident). Only explicitly
 *      registered claims are checked, so years, headings and rate inputs
 *      are never false-flagged.
 *
 * Why this exists: a single wrong number (a crossover at 5.6% instead of
 * 4.9%, a doubling time of 18.22 instead of 18.19 years) is invisible to
 * typecheck, to check-content and to check-links, but wrong in exactly the
 * way a reader would notice and a competitor would catch.
 *
 * Tolerances follow the number of decimals actually displayed, and errors are
 * compared against unrounded values — because that is how the numbers are
 * authored.
 *
 * Usage:
 *   pnpm check-numbers
 *
 * Exits 1 on any mismatch.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { auditClaims, CLAIMS } from './lib/numeric-claims';

const ROOT = process.cwd();
const CONTENT = path.resolve(ROOT, 'src/content/wiki');

/** Walk every .mdx file under the wiki content root. */
function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.mdx')) out.push(full);
  }
  return out;
}

/** Parse a table cell number, returning the value and decimals displayed. */
function parseNum(raw: string): { value: number; decimals: number } | null {
  const cleaned = raw
    .replace(/\u2212/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/,/g, '')
    .replace(/\+/g, '')
    .trim()
    .replace(/%/g, '')
    .replace(/\s*(years?|yrs?)\b/gi, '')
    .replace(/\u00d7/g, '')
    .replace(/x/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const decimals = cleaned.includes('.') ? cleaned.split('.')[1].length : 0;
  return { value: parseFloat(cleaned), decimals };
}

/** Exact time to reach `mult` times the starting value. */
function exactTime(rate: number, mult: number, continuous = false): number {
  return continuous ? Math.log(mult) / (rate / 100) : Math.log(mult) / Math.log(1 + rate / 100);
}

/** Which multiple a page is about (2 = doubling, 3 = tripling, 4 = quadrupling). */
function multiplierFor(rel: string): number {
  const low = rel.toLowerCase();
  if (low.includes('tripl') || low.includes('rule-of-114')) return 3;
  if (low.includes('quadrupl') || low.includes('rule-of-144')) return 4;
  return 2;
}

interface Issue {
  file: string;
  line: number;
  kind: string;
  rate: string;
  stated: string;
  actual: string;
  row: string;
}

const issues: Issue[] = [];
let checked = 0;
/** Corpus-relative path -> raw text, fed to the prose claim auditor. */
const corpus = new Map<string, string>();

for (const file of walk(CONTENT)) {
  const rel = path.relative(CONTENT, file).split(path.sep).join('/');
  const source = fs.readFileSync(file, 'utf8');
  corpus.set(rel, source);
  const lines = source.split('\n');
  const mult = multiplierFor(rel);
  let header: string[] = [];
  let inTable = false;

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      if (!inTable) {
        header = cells.map((h) => h.toLowerCase());
        inTable = true;
        return;
      }
      const rateMatch = /^(\d+(?:\.\d+)?)%$/.exec(cells[0] ?? '');
      if (!rateMatch || cells.length < 3) return;
      const rate = parseFloat(rateMatch[1]);
      const rowText = cells.join(' | ');

      const flag = (kind: string, stated: number, actual: number, decimals: number) => {
        checked++;
        const tol = 0.5 * Math.pow(10, -decimals) + 1e-9;
        if (Math.abs(stated - actual) > tol) {
          issues.push({
            file: rel,
            line: idx + 1,
            kind,
            rate: `${rate}%`,
            stated: stated.toFixed(decimals),
            actual: actual.toFixed(4),
            row: rowText,
          });
        }
      };

      // 1. exact columns
      header.forEach((h, j) => {
        if (!h.includes('exact') || j >= cells.length) return;
        const p = parseNum(cells[j]);
        if (!p) return;
        // A table can mix multiples in one grid ("exact double | exact
        // triple | exact quadruple"). The column header says which.
        let colMult = mult;
        if (h.includes('tripl')) colMult = 3;
        else if (h.includes('quadrupl')) colMult = 4;
        flag('exact', p.value, exactTime(rate, colMult, h.includes('continuous')), p.decimals);
      });

      // 2 + 3. error column and direction
      const errIdx = header.findIndex((h) => h.startsWith('error'));
      const exactIdx = header.findIndex((h) => h.includes('exact'));
      const ruleIdx = header.findIndex((h) => h.startsWith('rule'));
      if (errIdx >= 0 && exactIdx >= 0 && ruleIdx >= 0) {
        const pe = parseNum(cells[exactIdx]);
        const ps = parseNum(cells[errIdx]);
        if (pe && ps) {
          const trueExact = exactTime(rate, mult, header[exactIdx].includes('continuous'));
          const constMatch = /(\d+(?:\.\d+)?)/.exec(header[ruleIdx]);
          const constVal = constMatch ? parseFloat(constMatch[1]) : 0;
          const trueRule = constVal ? constVal / rate : 0;
          flag('error', Math.abs(ps.value), Math.abs(trueRule - trueExact), ps.decimals);
          checked++;
          // Only enforce the direction word when the row actually states one.
          // A table that reports signed errors without labelling them is
          // not wrong — forcing every such row to contain "over" or
          // "under" would be a rule about prose, not about arithmetic.
          const rowLow = rowText.toLowerCase();
          if (rowLow.includes('over') || rowLow.includes('under')) {
            const want = trueRule > trueExact ? 'over' : 'under';
            if (!rowLow.includes(want)) {
              issues.push({
                file: rel,
                line: idx + 1,
                kind: 'direction',
                rate: `${rate}%`,
                stated: want,
                actual: rowText,
                row: rowText,
              });
            }
          }
        }
      }

      // 2b. every "Rule of N" column must equal N / rate
      header.forEach((h, j) => {
        const m = /^rule of (\d+(?:\.\d+)?)/.exec(h);
        if (!m || j >= cells.length) return;
        const p = parseNum(cells[j]);
        if (!p) return;
        flag(`rule-of-${m[1]}`, p.value, parseFloat(m[1]) / rate, p.decimals);
      });

      // 4. compound growth column
      const popIdx = header.findIndex((h) => h.includes('population after'));
      if (popIdx >= 0 && popIdx < cells.length) {
        const pp = parseNum(cells[popIdx]);
        const yearsMatch = /after (\d+) years/.exec(header[popIdx]);
        if (pp && yearsMatch) {
          const years = parseInt(yearsMatch[1], 10);
          flag('population', pp.value, Math.pow(1 + rate / 100, years), pp.decimals);
        }
      }

      // 4b. "growth after N years" columns — the same compound-growth
      //     check, under the header wording the lookup tables use.
      header.forEach((h, j) => {
        const m = /growth after (\d+) years/.exec(h);
        if (!m || j >= cells.length) return;
        const p = parseNum(cells[j]);
        if (!p) return;
        flag('growth', p.value, Math.pow(1 + rate / 100, parseInt(m[1], 10)), p.decimals);
      });

      // 4c. "optimal numerator" columns — K(r) = r% * ln2 / ln(1+r),
      //     the constant that makes the shortcut exact at that rate.
      header.forEach((h, j) => {
        if (!h.includes('optimal numerator') || j >= cells.length) return;
        const p = parseNum(cells[j]);
        if (!p) return;
        const k = (rate * Math.log(2)) / Math.log(1 + rate / 100);
        flag('optimal-numerator', p.value, k, p.decimals);
      });

      // 5. APR tables: a nominal rate credited monthly, with its effective
      //    annual yield and the doubling time that follows from it
      const effIdx = header.findIndex((h) => h.includes('effective annual rate'));
      const dblIdx = header.findIndex((h) => h.includes('doubling time'));
      if (effIdx >= 0 && dblIdx >= 0) {
        const pe = parseNum(cells[effIdx]);
        const pd = parseNum(cells[dblIdx]);
        if (pe) {
          const eff = (Math.pow(1 + rate / 100 / 12, 12) - 1) * 100;
          flag('effective-yield', pe.value, eff, pe.decimals);
        }
        if (pd) {
          const dbl = (Math.log(2) / Math.log(1 + rate / 100 / 12)) / 12;
          flag('apr-doubling', pd.value, dbl, pd.decimals);
        }
      }
      return;
    }
    if (trimmed === '') {
      inTable = false;
      header = [];
    }
  });
}

// ---- Prose audit: body copy + FAQ answers not covered by tables ----
const prose = auditClaims(corpus, CLAIMS);
checked += prose.checked;

console.log(`checked ${checked} numeric assertions (table cells + prose claims)`);

if (issues.length || prose.issues.length) {
  const total = issues.length + prose.issues.length;
  console.error(`\n❌ ${total} numeric mismatch(es):\n`);
  for (const it of issues) {
    console.error(`  [table/${it.kind}] ${it.file}:${it.line}  ${it.rate}  stated=${it.stated}  actual=${it.actual}`);
    console.error(`      ${it.row}`);
  }
  for (const it of prose.issues) {
    console.error(`  [prose/${it.kind}] ${it.id}  ${it.file}`);
    console.error(`      ${it.detail}`);
  }
  process.exit(1);
}

console.log('✅ all numeric assertions consistent with the formulas');
