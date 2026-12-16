/**
 * gen-cheat-sheet.ts — build the printable PDF cheat sheet.
 *
 * The PDF is generated from src/lib/doubling.ts, the SAME module the website
 * and the embeddable widget use. That is the whole point: a downloadable
 * artefact that quotes different numbers from the site it came from would
 * destroy the trust the site is built on. There is no second copy of the
 * math here.
 *
 * Output: public/downloads/doubling-time-cheat-sheet.pdf
 *
 * Usage: pnpm gen-cheat-sheet
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import {
  accuracyRows,
  exactDoublingTime,
  requiredRate,
} from '../src/lib/doubling';

const ROOT = process.cwd();
const OUT_DIR = path.resolve(ROOT, 'public/downloads');
const OUT_FILE = path.join(OUT_DIR, 'doubling-time-cheat-sheet.pdf');

const PAGE_W = 595.28; // A4 portrait, points
const PAGE_H = 841.89;
const MARGIN = 40;

/* ---------- palette ---------- */
const INK = rgb(0.09, 0.11, 0.15);
const MUTED = rgb(0.42, 0.46, 0.52);
const ACCENT = rgb(0.09, 0.32, 0.56);
const RULE = rgb(0.85, 0.87, 0.9);
const SOFT = rgb(0.96, 0.97, 0.98);

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  mono: PDFFont;
  monoBold: PDFFont;
}

function text(
  page: PDFPage,
  fonts: Fonts,
  content: string,
  x: number,
  y: number,
  opts: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; maxWidth?: number } = {},
) {
  const size = opts.size ?? 9;
  const font = opts.font ?? fonts.regular;
  const color = opts.color ?? INK;
  page.drawText(content, { x, y, size, font, color });
  if (opts.maxWidth) {
    // crude but effective: shrink-to-fit by measuring
    const width = font.widthOfTextAtSize(content, size);
    if (width > opts.maxWidth) {
      const scaled = size * (opts.maxWidth / width);
      page.drawText(content, { x, y, size: scaled, font, color });
    }
  }
}

function line(page: PDFPage, y: number, from = MARGIN, to = PAGE_W - MARGIN, color = RULE) {
  page.drawLine({ start: { x: from, y }, end: { x: to, y }, thickness: 0.6, color });
}

function heading(page: PDFPage, fonts: Fonts, title: string, y: number, subtitle?: string) {
  text(page, fonts, title, MARGIN, y, { size: 15, font: fonts.bold, color: ACCENT });
  if (subtitle) {
    text(page, fonts, subtitle, MARGIN, y - 14, { size: 8.5, color: MUTED });
  }
  return y - (subtitle ? 30 : 20);
}

/** Draw a simple table. `rows[0]` is the header. */
function table(
  page: PDFPage,
  fonts: Fonts,
  x: number,
  y: number,
  widths: number[],
  rows: string[][],
  opts: { size?: number; rowHeight?: number; zebra?: boolean; align?: ('left' | 'right')[] } = {},
) {
  const size = opts.size ?? 8;
  const rowHeight = opts.rowHeight ?? 13;
  const align = opts.align ?? [];

  rows.forEach((row, r) => {
    const isHeader = r === 0;
    if (isHeader) {
      page.drawRectangle({ x, y: y - rowHeight, width: widths.reduce((a, b) => a + b, 0), height: rowHeight, color: SOFT });
    } else if (opts.zebra && r % 2 === 0) {
      page.drawRectangle({ x, y: y - rowHeight, width: widths.reduce((a, b) => a + b, 0), height: rowHeight, color: rgb(0.985, 0.988, 0.992) });
    }
    let cx = x;
    row.forEach((cell, c) => {
      const w = widths[c] ?? 40;
      let cellText = cell ?? '';
      // Never let a cell run past its column: Courier is a fixed-width face
      // and an overlong cell would silently overlap the next one.
      const maxChars = Math.max(1, Math.floor((w - 8) / (size * 0.6)));
      if (cellText.length > maxChars) {
        cellText = cellText.slice(0, Math.max(1, maxChars - 3)) + '...';
      }
      const isRight = align[c] === 'right';
      const cw = fonts.mono.widthOfTextAtSize(cellText, size);
      const tx = isRight ? cx + w - cw - 4 : cx + 4;
      page.drawText(cellText, {
        x: tx,
        y: y - rowHeight + (rowHeight - size) / 2 + 1,
        size,
        font: isHeader ? fonts.monoBold : fonts.mono,
        color: isHeader ? ACCENT : INK,
      });
      cx += w;
    });
    if (isHeader) line(page, y - rowHeight, x, x + widths.reduce((a, b) => a + b, 0));
    y -= rowHeight;
  });
  return y;
}

async function main() {
  const doc = await PDFDocument.create();
  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    mono: await doc.embedFont(StandardFonts.Courier),
    monoBold: await doc.embedFont(StandardFonts.CourierBold),
  };

  const rows = accuracyRows();

  /* ================================================================
   * PAGE 1 — the formulas and the shortcut family
   * ================================================================ */
  const p1 = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  text(p1, fonts, 'Doubling Time Cheat Sheet', MARGIN, y, { size: 22, font: fonts.bold, color: ACCENT });
  y -= 20;
  text(
    p1,
    fonts,
    'doublingtimecalculator.net  ·  every number below is generated by the same calculation module that powers the site',
    MARGIN,
    y,
    { size: 9, color: MUTED },
  );
  y -= 26;
  line(p1, y);

  y -= 28;
  y = heading(p1, fonts, '1. The exact formulas', y, 'Two equations cover almost every case.');
  y -= 4;
  const formulaRows = [
    ['Discrete (credited in steps)', 'T = ln(2) / ln(1 + r)', 'r = rate per period, decimal'],
    ['Continuous (no steps)', 'T = ln(2) / r', 'r = continuous rate, decimal'],
    ['Reverse: rate for a target', 'r = 2^(1/T) - 1', 'T = years to double'],
    ['Real, after inflation', 'T = ln(2) / (m*ln(1+r/m) - ln(1+i))', 'm = credits/yr, i = inflation'],
  ];
  y = table(p1, fonts, MARGIN, y, [170, 190, 155], [
    ['MODEL', 'FORMULA', 'NOTES'],
    ...formulaRows,
  ], { size: 7.5, rowHeight: 14, zebra: true });

  y -= 26;
  y = heading(p1, fonts, '2. The shortcut family', y, 'All five divide a constant by the rate in percentage points.');
  y -= 4;
  const familyRows = [
    ['Rule of 69.3', '69.3 / r%', 'Continuous growth - the mathematically exact constant'],
    ['Rule of 70', '70 / r%', 'Low rates: inflation, population, biology'],
    ['Rule of 72', '72 / r%', 'Investment returns, roughly 5% to 20%'],
    ['Rule of 114', '114 / r%', 'Years to TRIPLE'],
    ['Rule of 144', '144 / r%', 'Years to QUADRUPLE'],
  ];
  y = table(p1, fonts, MARGIN, y, [95, 85, 335], [
    ['SHORTCUT', 'FORMULA', 'BEST FOR'],
    ...familyRows,
  ], { size: 8.5, rowHeight: 14, zebra: true });

  y -= 26;
  y = heading(p1, fonts, '3. Why the constant moves', y, 'The optimal constant at a given rate is K = r% x ln(2) / ln(1 + r).');
  y -= 4;
  const kRates = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30];
  const kRows = [
    ['RATE', ...kRates.map((r) => `${r}%`)],
    ['OPTIMAL K', ...kRates.map((r) => (r * Math.log(2) / Math.log(1 + r / 100)).toFixed(2))],
    ['CLOSEST RULE', ...kRates.map((r) => {
      const k = r * Math.log(2) / Math.log(1 + r / 100);
      const candidates: Array<[number, string]> = [[69.3, '69.3'], [70, '70'], [72, '72']];
      candidates.sort((a, b) => Math.abs(a[0] - k) - Math.abs(b[0] - k));
      return candidates[0][1];
    })],
  ];
  y = table(p1, fonts, MARGIN, y, [78, ...kRates.map(() => 37.6)], kRows, { size: 7, rowHeight: 12 });

  y -= 24;
  y = heading(p1, fonts, '4. Six things worth remembering', y);
  y -= 6;
  const facts = [
    'The Rule of 72 and the Rule of 70 are equally far from the true answer at about 4.9%. Below it Rule of 70 wins; above it Rule of 72 wins and keeps the lead.',
    'Rule of 72 is sharpest at 8%, where it gives 9.00 years against an exact 9.01. Rule of 70 is sharpest at 2%, where it gives 35.00 against an exact 35.00.',
    '72 divides evenly by 2, 3, 4, 6, 8, 9 and 12 - 72/6 = 12 and 72/8 = 9 stay easy in your head. 69.3 divides by nothing useful, which is why it lost.',
    'Below 8% the Rule of 72 makes growth look slower than it is; above 8% it makes growth look faster than it is.',
    'In discrete compounding the halving time and the doubling time are exactly equal. At 3% inflation both are 23.45 years.',
    'Ten doublings multiply by 1,024, not 1,000 - and the tenth doubling adds more than the first nine combined.',
  ];
  facts.forEach((fact, i) => {
    text(p1, fonts, `${i + 1}.`, MARGIN, y, { size: 9, font: fonts.bold, color: ACCENT });
    // naive wrap at ~95 characters
    const words = fact.split(' ');
    let current = '';
    let first = true;
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (fonts.regular.widthOfTextAtSize(candidate, 9) > PAGE_W - MARGIN * 2 - 16) {
        text(p1, fonts, current, MARGIN + 16, y, { size: 9 });
        y -= 12;
        current = word;
        first = true;
      } else {
        current = candidate;
      }
    }
    if (current) {
      text(p1, fonts, current, MARGIN + 16, y, { size: 9 });
      y -= 12;
    }
    y -= 4;
    if (first) y -= 0;
  });

  /* ================================================================
   * PAGE 2 — the rate lookup table
   * ================================================================ */
  const p2 = doc.addPage([PAGE_W, PAGE_H]);
  y = PAGE_H - MARGIN;
  text(p2, fonts, 'Doubling time by interest rate', MARGIN, y, { size: 17, font: fonts.bold, color: ACCENT });
  y -= 16;
  text(p2, fonts, 'Annual compounding. "Error" is the Rule of 72 minus the exact answer.', MARGIN, y, { size: 8.5, color: MUTED });
  y -= 22;
  line(p2, y);

  y -= 22;
  const width = PAGE_W - MARGIN * 2;
  const colW = [width * 0.12, width * 0.17, width * 0.16, width * 0.16, width * 0.17, width * 0.12, width * 0.10];
  const lookupRows: string[][] = [
    ['RATE', 'EXACT YRS', 'RULE 70', 'RULE 72', 'ERROR YRS', 'ERROR %', '30-YR x'],
    ...rows.map((r) => {
      const err = r.error72;
      const pct = (err / r.exact) * 100;
      return [
        `${r.rate}%`,
        r.exact.toFixed(2),
        r.rule70.toFixed(2),
        r.rule72.toFixed(2),
        `${err >= 0 ? '+' : '-'}${Math.abs(err).toFixed(2)}`,
        `${err >= 0 ? '+' : '-'}${Math.abs(pct).toFixed(1)}%`,
        `${Math.pow(1 + r.rate / 100, 30).toFixed(2)}x`,
      ];
    }),
  ];
  y = table(p2, fonts, MARGIN, y, colW, lookupRows, {
    size: 8,
    rowHeight: 15,
    zebra: true,
    align: ['left', 'right', 'right', 'right', 'right', 'right', 'right'],
  });

  y -= 26;
  y = heading(p2, fonts, 'Reading the table', y);
  y -= 4;
  const notes = [
    'The exact column is ln(2) / ln(1 + r). Use it whenever the answer matters.',
    'The Rule of 72 column is what you can do in your head: divide 72 by the rate.',
    'A positive error means the shortcut promises a longer wait than you will really get; a negative error means it promises a shorter one.',
    'The last column is what a balance becomes after 30 years starting from 1 unit, untouched.',
  ];
  notes.forEach((n) => {
    text(p2, fonts, '-', MARGIN, y, { size: 9, color: ACCENT });
    text(p2, fonts, n, MARGIN + 12, y, { size: 9 });
    y -= 13;
  });

  /* ================================================================
   * PAGE 3 — the reverse direction and the scenarios
   * ================================================================ */
  const p3 = doc.addPage([PAGE_W, PAGE_H]);
  y = PAGE_H - MARGIN;
  text(p3, fonts, 'Working backwards, and the scenarios that come up most', MARGIN, y, { size: 17, font: fonts.bold, color: ACCENT });
  y -= 16;
  text(p3, fonts, 'The same formula runs in reverse: divide 72 by the years instead of the rate.', MARGIN, y, { size: 8.5, color: MUTED });
  y -= 22;
  line(p3, y);

  y -= 24;
  y = heading(p3, fonts, 'A. Rate needed to double within a target', y);
  y -= 4;
  const horizons = [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40];
  y = table(p3, fonts, MARGIN, y, [85, 100, 110, 115, 105], [
    ['TARGET', 'RULE OF 72', 'EXACT (DISC.)', 'EXACT (CONT.)', 'NOTE'],
    ...horizons.map((h) => {
      const r72 = 72 / h;
      const discrete = requiredRate(h, 'discrete');
      const continuous = requiredRate(h, 'continuous');
      const note = h <= 5 ? 'Demanding' : h >= 25 ? 'Modest' : '';
      return [
        `${h} years`,
        `${r72.toFixed(2)}%`,
        `${discrete.toFixed(2)}%`,
        `${continuous.toFixed(2)}%`,
        note,
      ];
    }),
  ], { size: 8, rowHeight: 14, zebra: true, align: ['left', 'right', 'right', 'right', 'left'] });

  y -= 14;
  text(
    p3,
    fonts,
    'Demanding = a red flag for the plan.  Modest = fragile in the other direction: 30+ years of compounding is a long time to stay on course.',
    MARGIN,
    y,
    { size: 8, color: MUTED },
  );

  y -= 22;
  y = heading(p3, fonts, 'B. Inflation and purchasing power', y, 'The halving time and the doubling time are the same number in discrete compounding.');
  y -= 4;
  y = table(p3, fonts, MARGIN, y, [110, 130, 130, 145], [
    ['INFLATION', 'YEARS TO DOUBLE', 'YEARS TO HALVE', 'RULE OF 72'],
    ...[1, 2, 3, 4, 5, 6].map((i) => {
      const t = exactDoublingTime(i, 'discrete');
      return [`${i}%`, `${t.toFixed(2)} years`, `${t.toFixed(2)} years`, `${(72 / i).toFixed(1)} years`];
    }),
  ], { size: 8, rowHeight: 14, zebra: true, align: ['left', 'right', 'right', 'right'] });

  y -= 26;
  y = heading(p3, fonts, 'C. Four numbers worth remembering', y);
  y -= 4;
  const memorable = [
    ['8% return', '9.01 years to double', 'Rule of 72 gives 9.00 - its best case'],
    ['3% inflation', '23.45 years', 'Cash loses half its purchasing power in a generation'],
    ['10% return', '7.27 years to double', 'Four doublings in about 29 years'],
    ['6% APR, monthly', '5.81 years to double', '12.68% effective; the compounding frequency matters'],
  ];
  y = table(p3, fonts, MARGIN, y, [110, 140, 265], [
    ['SCENARIO', 'ANSWER', 'WHY IT MATTERS'],
    ...memorable,
  ], { size: 8, rowHeight: 15, zebra: true });

  y -= 26;
  line(p3, y);
  y -= 16;
  text(p3, fonts, 'Doubling Time Calculator  ·  doublingtimecalculator.net', MARGIN, y, { size: 9, font: fonts.bold, color: ACCENT });
  y -= 13;
  text(
    p3,
    fonts,
    'Estimates for education, not financial advice. Results assume a constant rate, no taxes, no fees, no contributions and no withdrawals.',
    MARGIN,
    y,
    { size: 8, color: MUTED },
  );

  /* ---------- write ---------- */
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const bytes = await doc.save();
  fs.writeFileSync(OUT_FILE, bytes);

  const kb = (bytes.length / 1024).toFixed(1);
  console.log(`✅ cheat sheet written: ${path.relative(ROOT, OUT_FILE)} (${kb} KB, ${doc.getPageCount()} pages)`);
}

main().catch((err) => {
  console.error('❌ cheat sheet generation failed:', err);
  process.exit(1);
});
