/**
 * Read [vars] out of wrangler.toml.
 *
 * [WHY]:    Two different variable systems meet in this repo. Astro reads
 *           SITE_URL from `process.env` (Node side, at config load time),
 *           while PUBLIC_* ids are read through `import.meta.env` (Vite
 *           side, at build time). Vite does NOT read wrangler.toml — so a
 *           build that runs anywhere other than the Cloudflare dashboard
 *           silently produces a site with no analytics and no ads, with
 *           no error to explain it.
 *
 *           Making wrangler.toml the single source of truth means a local
 *           build, a CI build and a Pages build all see the same values —
 *           it is the same file Cloudflare itself reads.
 *
 * [INPUT]:  wrangler.toml [vars] section. Commented-out lines are skipped:
 *           an unset variable means "this feature is off", and both Astro
 *           and Vite treat an undefined PUBLIC_* as off anyway.
 * [OUTPUT]: A flat map of key → value for every active [vars] entry.
 * [BOUND]:  Only the flat `KEY = "value"` form. Cloudflare's wrangler.toml
 *           format allows nested tables, but this repo's [vars] is flat by
 *           construction — every value is a string.
 */

import fs from 'node:fs';
import path from 'node:path';

export function readWranglerVars(root = process.cwd()): Record<string, string> {
  const file = path.join(root, 'wrangler.toml');
  if (!fs.existsSync(file)) return {};

  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const vars: Record<string, string> = {};

  // Walk the lines instead of matching the block with one regex. Two
  // traps make the regex form wrong:
  //   • "^[vars]" also matches the word inside the file's own comment
  //     prose ("edit [vars] below"), so the header must be a whole line;
  //   • with the /m flag, "$" is an END-OF-LINE anchor, so a lookahead of
  //     "(?=^\[|$)" stops the capture after the FIRST line instead of at
  //     the end of the table.
  // Line-splitting sidesteps both.
  let inVars = false;
  for (const rawLine of lines) {
    // trim() also removes the trailing \r of a CRLF file — without it
    // every value line would fail the value regex below.
    const line = rawLine.trim();

    if (line.startsWith('[')) {
      // A new table starts. [vars] turns the block on; anything else
      // turns it off. A [vars.foo] subsection is a shape this helper
      // does not model and is skipped.
      inVars = line === '[vars]';
      continue;
    }

    if (!inVars) continue;
    if (!line || line.startsWith('#')) continue;

    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"([^"]*)"$/);
    if (m) vars[m[1]] = m[2];
  }
  return vars;
}
