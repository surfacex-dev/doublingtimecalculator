/**
 * Search index + old-webview syntax gates.
 *
 * Two contracts that keep silently breaking without any other gate going red:
 *
 *  1. **Pagefind indexing.** Once ANY page on the site marks
 *     `data-pagefind-body`, unmarked pages are excluded from the index
 *     entirely. Losing that attribute on ArticlePage would drop all 29 wiki
 *     pages out of site search while every other gate stays green.
 *  2. **ES2018 syntax.** Pagefind's UI bundle and the inline scripts must
 *     parse on old WebView kernels (WeChat X5, pre-13.4 Safari). Optional
 *     chaining / nullish coalescing / optional catch binding are SyntaxErrors
 *     there, and the affected feature fails with no build error at all.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

describe('search index contract (Pagefind)', () => {
  const src = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), 'utf8');

  it('ArticlePage opts content pages into the search index', () => {
    // Pagefind's rule: once ANY page on the site marks a data-pagefind-body
    // (ArticlePage does), unmarked pages are excluded from the index
    // entirely. Losing this attribute would silently drop all 29 wiki pages
    // out of site search while every gate stays green.
    expect(src('src/components/article/ArticlePage.astro')).toContain('data-pagefind-body');
  });

  it('SearchButton wires the search entry without a layout-proxy hop', () => {
    // 2026-09-13 移动端无反应修复:SearchButton 直接绑定 [data-open-search]
    // (不再经由布局脚本的 .click() 代理),inline 脚本保持 ES2018 语法可被
    // 老内核(微信 X5/旧 WKWebView)解析——?. 与 ?? 在不可转译的 inline 脚本
    // 里是整段 SyntaxError,搜索全盘失效。锚在 SearchButton 侧,防回退。
    const searchButton = src('src/components/header/SearchButton.astro');
    const inlineScript = searchButton.match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1] ?? '';
    expect(inlineScript).toContain("querySelectorAll('[data-open-search]')");
    expect(inlineScript).not.toMatch(/\?\?|\?\./);
  });

  it('postbuild lowers the Pagefind bundles to ES2018 (old-webview input mount)', () => {
    // pagefind-ui.js ships with optional chaining — a SyntaxError on WeChat
    // X5 / pre-13.4 Safari kernels, so PagefindUI never mounts and the search
    // dialog opens with NO input inside. The postbuild transpile step lowers
    // every dist/pagefind/*.js in place; dropping it silently re-breaks
    // search on those phones while every other gate stays green.
    const pkg = JSON.parse(src('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts.postbuild).toContain('node scripts/transpile-pagefind.mjs');
    expect(src('scripts/transpile-pagefind.mjs')).toContain("target: ['es2018']");
    // Per-deploy cache fingerprint: the CF zone clamps browser max-age, so
    // every HTML import of the UI bundle must carry a ?v=<hash> query or
    // fixed bundles take hours to reach returning phones.
    expect(src('scripts/transpile-pagefind.mjs')).toContain('pagefind-ui.js?v=');
    // 2026-09-14 修复:指纹替换只允许命中模板字面量 URL(文件名后随反引号)。
    // 全局盲替换会把 ?v= 注进 bundle 内部的正则字面量(basePath 派生用的
    // import.meta.url.match),`?` 在正则里是量词,注入后该正则对任何 URL
    // 永远失配——当前 esbuild shim 使其惰性,收窄防未来构建形态变化踩雷。
    expect(src('scripts/transpile-pagefind.mjs')).toContain('(?=`)');
    // 2026-09-14 astro 7 迁移:Vite 8 默认 CSS 压缩器(Lightning CSS)会把
    // `@media (min-width:…)` 重写成区间语法(`width>=640px`),2023 年前的内核
    // (旧 X5、Safari <16.4)整条丢弃 = Tailwind 全部断点失效;构建管线钉住
    // esbuild 压缩 + postbuild 对渲染期内联样式(不吃 cssMinify)降级收口。
    expect(src('astro.config.ts')).toContain("cssMinify: 'esbuild'");
    expect(src('scripts/transpile-pagefind.mjs')).toContain('min-$1:');
  });

  it('every is:inline script in src stays ES2018-parseable (old-webview syntax gate)', () => {
    // 2026-09-14 修复批:上一条只锚了 SearchButton 单文件,同日的公告关闭
    // 脚本带着可选链落进产物,微信 X5/pre-13.4 Safari 上整段 SyntaxError,
    // 公告 × 直接失灵——门禁缺的不是纪律而是覆盖面。升级为全仓扫描:任何
    // is:inline 脚本体内不得出现可选链 / 空值合并 / 可选 catch 绑定。
    // 处理型 <script>(Vite 打包转译)不受此约束。
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        return e.isDirectory() ? walk(p) : e.name.endsWith('.astro') ? [p] : [];
      });
    const offenders: string[] = [];
    for (const file of walk(path.resolve(ROOT, 'src'))) {
      const content = fs.readFileSync(file, 'utf8');
      const re = /<script[^>]*is:inline[^>]*>([\s\S]*?)<\/script>/g;
      let m: RegExpExecArray | null;
      let n = 0;
      while ((m = re.exec(content))) {
        n += 1;
        const hits: string[] = [];
        if (/\?\./.test(m[1])) hits.push('optional chaining');
        if (/\?\?/.test(m[1])) hits.push('nullish coalescing');
        if (/catch\s*\{/.test(m[1])) hits.push('optional catch binding');
        if (hits.length) {
          offenders.push(`${path.relative(ROOT, file)} [script #${n}]: ${hits.join(', ')}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
