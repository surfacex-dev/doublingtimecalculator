# 开发指导（给 Doubling Time Calculator 写代码）

> 面向本站维护者。**硬约束（Agent 自动加载）在仓库根 [AGENTS.md](../AGENTS.md)**，
> 本文解释**为什么**以及**怎么扩展**。
> 只写内容请看 [content-format.md](./content-format.md)。

## 0. 第一条规则：三层分离

```
Code 层    src/pages, src/components, src/lib, src/i18n    — 结构性代码
Config 层  src/config, src/locales, src/styles, wrangler.toml, astro.config.ts — 站点参数
Content 层 src/content/wiki, src/locales/<loc>.json 的 home 数据 — 内容
```

**每次写代码前自问：这个改动会不会增加"升级时要手工重做"的负担？**
新功能尽量落在 Code 层且默认关闭（env 门控 / optional 字段），这样内容层可以自由
替换而不必跟着改代码。

## 1. 验证清单（每次改动后，提交前）

```bash
pnpm check            # astro check —— 0 errors
pnpm lint             # eslint —— 0 errors 0 warnings
pnpm test             # vitest —— 全过（纯函数放 lib/，不依赖 astro:content）
pnpm build            # Zod schema 校验 + 全站构建
pnpm check-config     # 导航 / locale / 部署域名一致性
pnpm check-numbers    # 数字不漂移：正文数字 vs src/lib/doubling.ts
pnpm check-content    # 内容 lint（改了 MDX 时）
pnpm check-links      # 内链审计（build 之后，必须跑）
pnpm check-sitemap    # sitemap 覆盖
pnpm check-i18n -- --strict-ui   # 加了 locale JSON key 后
```

改了 `.astro` 路由文件 → **必跑 build**（`getStaticPaths` 的错误只在构建时暴露）。
改了 workflow YAML → `python -c "import yaml,sys; yaml.safe_load(open('<file>'))"`
（缩进断裂翻过车）。

## 2. 常见扩展模式

### 2.1 加一个 frontmatter 字段

1. `src/content.config.ts` 加 Zod 字段（**必须 optional 或带 default**——旧文章
   永远要能构建）
2. 消费端：
   - 页面渲染 → `ArticlePage.astro`
   - 结构化数据 → `src/lib/seo.ts` 加 builder（纯函数 + 测试）
3. UI 文案 → `src/locales/en.json` 加 key（**禁止组件里硬编码文字**）
4. 文档：`docs/content-format.md` 字段表加一行
5. 若 AI 要能产这类内容：`.agent/skills/dtc-new-article` 的 Step 2 硬规则同步更新

### 2.2 加一个 MDX 组件

- 放 `src/components/mdx/`，零 JS 优先（原生 `<details>` / `<dialog>`），
  颜色只走 `var(--brand)` token
- 语义色 warn/danger 用 amber/red Tailwind（先例：过期横幅、Callout）
- 至少有一篇文章用它（否则没人知道它存在）
- `docs/content-format.md` 组件清单 + AGENTS.md 组件词汇表同步

### 2.3 加一个页面类型（如 `/tags`、`/recent`）

- 英文无前缀：`src/pages/<name>.astro`；其他语言：`src/pages/[locale]/<name>.astro`
- **必须**双语两份（路由结构见 AGENTS.md）
- hreflang：`languageAlternates((loc) => pathFor(loc), locales)`
- **不回退英文的列表页**（tags）：hreflang 和语言切换器只列该内容真实存在的语言
- URL 帮助函数一律放 `src/lib/url.ts`（纯函数可测，别在组件里拼）

### 2.4 加一个脚本（`scripts/`）

- 只用 node 内置依赖 + tsx，不引第三方
- 只读审计类（`check-*`）→ exit 1 可 gate CI；改写类 → 交互确认 + `--dry-run`
- package.json scripts 注册 + AGENTS.md 命令区同步 + 本文第 1 节验证清单按需更新

### 2.5 加一个 CI 步骤 / workflow

- 只读审计 → 可直接进 `ci.yml`；**会写仓库的** → 单独 workflow + `permissions`
  最小化 + 产出走 PR 或 issue，**永不直推 main**

### 2.6 加一个计算公式（最敏感的一类）

**所有数字只有一个来源：`src/lib/doubling.ts`。**

1. 在 `src/lib/doubling.ts` 里实现纯函数（无副作用、可单测）
2. `tests/doubling.test.ts` 加单测（边界值、已知解、单调性）
3. 若这个数字出现在 MDX 正文里 → `scripts/check-numbers.ts` 登记校验规则
4. 若出现在首页/组件里 → 组件从 `src/lib/doubling.ts` import，**不许内联字面量**
5. `pnpm check-numbers` 是门禁，不是建议

## 3. 关键架构决策（为什么是这样）

| 决策 | 为什么 | 推翻条件 |
|---|---|---|
| 纯 Astro，交互只做原生 JS 小岛 | Lighthouse 高分 + 无 React runtime 体积 | 无 |
| 一切可选功能 env 门控默认关闭 | 开箱 = 零广告零 cookie 零第三方脚本 | 无 |
| 文章详情回退英文、列表页不回退 | 详情追求可达（URL 永不 404），列表追求准确 | 无 |
| 纯函数放 `lib/`，不碰 `astro:content` | vitest 无法加载 content layer，纯函数必须隔离 | 无 |
| tags 页语言切换器限 availableLocales | 切换器链到 404 = 流失 + SEO 负信号 | 无 |
| 脚本 = AI 的验证后端 | 内容生产交给对话，脚本只做确定性质检 | 无 |
| 自动 workflow 只开 issue / PR，不改内容 | 自动改内容的供应链与质量风险不可控，人工门控必须保留 | 出现可靠的确定性数据源时 |

## 4. 发版流程（SemVer）

```
1. 全部改动已合入 main，第 1 节验证清单全绿
2. 版本三处同步：
   - package.json "version"
   - src/config/site.ts 的 version
   - docs/roadmap.md 顶部「当前版本」行
3. CHANGELOG.md：[Unreleased] 段落改日期标题 + 底部 compare 链接加一行 +
   [Unreleased] 指针上移到新版本
4. AGENTS.md Status 段更新版本与要点
5. commit:feat(vX.Y): ... 一个 + git commit --allow-empty -m "chore(release): vX.Y.0" 一个
6. git push origin main（CI 绿 + Cloudflare Pages 自动部署）
7. gh release create vX.Y.0 --latest --notes "<CHANGELOG 同款摘要>"
```

> `pnpm check-versions` 会把上面第 2 步的三处 + CHANGELOG 段号 + AGENTS Status
> 一次性比对，红了直接报。**不要靠纪律，改完跑一次它。**

Minor = 新功能（默认关闭 / 向后兼容）；Patch = 修复；Major = breaking
（需在 CHANGELOG 写迁移说明）。

## 5. 测试策略

- **只测纯函数**：`lib/doubling`、`lib/url`、`lib/seo`、`lib/content-utils`
  （`parseEntryId` / `isPossiblyOutdated` / `estimateReadMinutes` 等已从
  `i18n/content` 下沉；依赖 `astro:content` 的加载器不进 vitest，新纯逻辑请下沉到 `lib`）
- 不测 `.astro` 组件（构建 + `check-*` 已覆盖）
- 新增纯函数 → 同步加测试；修 bug → **先加复现测试再修**
- 门禁型测试（contracts / gates）盯的是"约束不许被悄悄改掉"，比覆盖率更重要

## 6. 复杂度预算

新能力动手前先回答：**它属于哪一层**？核心站点行为 / 可选插件（默认关闭，env 门控）
/ 运维脚本 / 文档 SOP。答案不是"核心站点行为"就不要往主运行时加代码——本站的价值
在读者拿到的**每一个数字都可信**，不在功能数量。

已钉死的机制约束：

- **UI JSON 零双跳断言**：所有 `shared` / `home` / `nav` 文案走 `getUi` 的
  结构化类型（`typeof en`、`SharedUi`、`HomeUi`），拼错键 typecheck 即红；
  `as unknown as` 全仓零容忍；动态键访问用 `keyof typeof` 收窄，不用断言糊。
- **核心文件体积敏感清单**：`ArticlePage.astro` / `BaseLayout.astro` /
  `SearchButton.astro` / `DoublingCalculator.astro` 新增功能优先**组件化拆分**
  而非追加。
- **构建零 warning 是常态**：新 warning 出现即清因，不积累"习惯了黄条"的钝化。
- **ES2018 语法门禁**：`?.` / `??` / `catch {}` 在微信 X5 与 Safari < 16.4 上是
  SyntaxError。`tests/search-index.test.ts` 会扫全仓 `is:inline` 脚本。

## 7. 已知踩坑速查（完整版见 AGENTS.md「Astro Content Layer Gotchas」）

| 坑 | 规则 |
|---|---|
| getStaticPaths 看不到文件顶层 const | 数据全部 inline 进函数体 |
| `Astro.params.slug` 读 rest 参数 | 不是 `Astro.props.slug` |
| `getEntry` 不要带 `.mdx` 后缀，`getCollection` 的 id 带 | 用 `parseEntryId` |
| content layer 的 base 目录不存在 | 只 warn 不崩，但会得到空集合 |
| workflow YAML `run: \|` 块内 shell 续行缩进 | 续行必须 ≥ 块缩进 |
| tailwind 无 `nav-foreground` token | 用 `.card` 或 `primary-foreground` |
| Pagefind 产物含 ES2020 语法 | `scripts/transpile-pagefind.mjs` 降级到 ES2018 |
