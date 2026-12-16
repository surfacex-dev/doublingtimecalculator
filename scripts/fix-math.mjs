import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const base = 'src/content/wiki/en';
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p));
    else if (e.name.endsWith('.mdx')) out.push(p);
  }
  return out;
}
let changed = 0;
for (const file of await walk(base)) {
  let s = await readFile(file, 'utf8');
  const before = s;
  // Display math blocks: $$ ... $$ (possibly multiline) -> fenced text block
  s = s.replace(/\$\$\n?([\s\S]*?)\n?\$\$/g, (_, body) => '```text\n' + body.trim() + '\n```');
  // Remaining inline math $...$ -> inline code (skip bare dollar amounts)
  s = s.replace(/\$([^\$\n]+?)\$/g, (m, inner) => {
    if (/^\d/.test(inner) && !/[=^/\\a-z]/i.test(inner)) return m;
    return '`' + inner.trim() + '`';
  });
  if (s !== before) {
    await writeFile(file, s, 'utf8');
    changed++;
  }
}
console.log('Fixed math in', changed, 'files');
