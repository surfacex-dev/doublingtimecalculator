# MDX 文章格式

> 怎么写一篇 Doubling Time Calculator 的 MDX 文章。**文章是这个站唯一的内容载体，文件路径即 URL。**

---

## 文件位置与 URL 映射

文章放在 `src/content/wiki/<locale>/<category>/<slug>.mdx`：

```
src/content/wiki/en/rules/rule-of-72.mdx            → /rules/rule-of-72
src/content/wiki/en/guides/doubling-time-formula.mdx → /guides/doubling-time-formula
src/content/wiki/en/scenarios/debt-doubling.mdx     → /scenarios/debt-doubling
src/content/wiki/en/tools/required-rate.mdx          → /tools/required-rate
```

> `category` 必须是 `src/config/navigation.ts` 的 `CONTENT_TYPES` 之一：
> `tools`（计算器）/ `rules`（法则）/ `scenarios`（场景）/ `guides`（指南）。
> **新建分类必须先有文章，再进 `navigation.ts`**——空分类的列表页是 thin content
> （百词级空状态页），进了导航就会进 sitemap，变成「邀请收录」的低质页面。
> 正确顺序：先写好第一批 3–5 篇文章放进新分类目录，再把分类加进导航。

---

## Frontmatter（YAML 头部）

每篇文章用 YAML frontmatter 声明元数据。**构建时用 Zod schema 校验**
（`src/content.config.ts`）——字段缺失或类型错误会直接让 build 失败。

```mdx
---
title: 'Rule of 72 Calculator - Rule of 72 vs 70 vs 69.3'
description: 'Compare the Rule of 72 against Rule of 70 and 69.3 across rates from 1% to 30%, with the exact answer beside each shortcut.'
category: 'tools'
date: 2026-12-16
lastModified: 2026-12-16
tags: ['rule-of-72', 'accuracy', 'comparison']
summary: 'The Rule of 72 estimates doubling time by dividing 72 by the annual growth rate. It is most accurate near 8%; below about 4.9% the Rule of 70 is closer, and above it Rule of 72 pulls ahead.'
faq:
  - question: 'What is the Rule of 72?'
    answer: 'A shortcut for estimating doubling time: divide 72 by the annual growth rate in percent.'
---
```

### 字段说明

| 字段           | 类型     | 必填 | 校验规则                             | 用途                                     |
| -------------- | -------- | ---- | ------------------------------------ | ---------------------------------------- |
| `title`        | string   | ✅   | ≤ 80 字符                            | SEO title + H1（正文不写 H1）            |
| `description`  | string   | ✅   | 40–165 字符                          | meta description + 文章副标题            |
| `category`     | string   | ✅   | 必须是 `CONTENT_TYPES` 之一          | 决定 URL 路径和列表页归属                |
| `date`         | date     | ✅   | ISO 格式（YYYY-MM-DD）               | 发布日期 + Article JSON-LD datePublished |
| `lastModified` | date     | 可选 | ISO 格式                             | 最后修改日期（JSON-LD dateModified + sitemap lastmod；`scenarios` 超 365 天自动显示"可能过期"提示） |
| `image`        | string   | 可选 | 相对 MDX 文件的路径（走 Astro Image） | 封面图（og:image，缺省用 hero）           |
| `tags`         | string[] | 可选 | 默认 `[]`                            | "相关文章"推荐 + 标签聚合页（`/tags/<tag>`） |
| `draft`        | boolean  | 可选 | 默认 `false`                         | 草稿：`pnpm dev` 可预览，生产构建完全排除（页面/列表/RSS/sitemap） |
| `noindex`      | boolean  | 可选 | 默认 `false`                         | 设为 `true` 禁止搜索引擎索引此页         |
| `summary`      | string   | 可选 | ≤ 400 字符（40–60 词直答）           | Quick Answer 卡片 + AI Overviews 摘要候选 |
| `author`       | string   | 可选 | 缺省用 `site.defaultAuthor`           | 作者署名（E-E-A-T）                       |
| `faq`          | object[] | 可选 | 每项 `{question, answer}`（非空字符串） | 文末可见 FAQ 区块 + FAQPage JSON-LD（可见内容与结构化数据一致，符合 Google 富结果政策） |

> `image` 的路径是**相对 MDX 文件**的，例如 `image: '../../../assets/covers/rule-of-72.png'`。
> 没有封面不是错误——页面会退回默认 hero 图。`pnpm gen-covers` 可以按标题自动生成
> 品牌色封面并回写 frontmatter。

### 可在 MDX 中使用的组件

MDX 里可以直接 import 组件（无需任何配置）：

```mdx
import Callout from '~/components/mdx/Callout.astro';
import Accordion from '~/components/mdx/Accordion.astro';
import AffiliateLink from '~/components/mdx/AffiliateLink.astro';

<Callout type="warn" title="别把速算法当精确解">
  Rule of 72 是近似值。8% 时它给出 9.0 年，精确解是 9.01 年——差得不多，但它
  永远不是推导结果。
</Callout>

<Callout type="tip">
  需要反向计算（多少年翻倍 → 需要多少利率）时用
  `r = 2^(1/t) − 1`。
</Callout>

<Accordion title="推导过程">……</Accordion>
```

- **Callout** — 提示框，`type`: `info`（默认）/ `tip` / `warn` / `danger`，零 JS
- **Accordion** — 原生 `<details>` 折叠面板，用于放推导细节或长表格，零 JS
- **AffiliateLink** — 联盟/外链 CTA 卡片，自动带 `rel="sponsored nofollow"`

> 交互组件（计算器）不要放进 MDX——它们是 Astro 组件，在页面层挂载。

### 封面图（可选）

封面决定该页在 Google 图片搜索与分享卡片里的呈现。有两条路径：

1. `pnpm gen-covers` — 用站点名 + 品牌色 + 标题自动生成排版封面，
   并自动写入 frontmatter `image` 字段。**推荐**：零设计成本、风格统一。
2. 自备图片放进 `src/assets/covers/`，frontmatter 写相对路径，
   尺寸建议 1200×675（16:9）。

正文内联图放 `public/images/articles/`，建议 16:9（globals.css 为正文图预留了
16:9 盒子，非 16:9 会信箱式留边——不裁剪、零 CLS）。

### 作者体系

frontmatter `author` 除署名展示外，还可在 `src/config/authors.ts` 注册该作者的
主页 URL / 社交链接——文章头署名变成链接，Article JSON-LD 的 author 从
Organization 升级为 **Person**（E-E-A-T 加分）。不注册则维持原样。

### 校验失败示例

```mdx
---
title: 'Rule of 72' # ❌ 太笼统（不致命，但 SEO 差）
description: 'Short' # ❌ 少于 40 字符，build 失败
category: 'formula' # ❌ 不在 CONTENT_TYPES，路由 404
date: '上周二' # ❌ 不是 ISO 格式，Zod 解析失败
---
```

---

## 正文规则

### 数字只有一个来源

**正文里每一个数字都必须能由 `src/lib/doubling.ts` 复现。** 这是本站的核心契约：

- 需要表格？写一个由计算模块生成的表，或让 `scripts/check-numbers.ts` 登记它。
- 需要举例？先跑一遍计算模块，把结果抄进去，别凭记忆写。
- `pnpm check-numbers` 是「数字不漂移」的唯一保障，已接入 CI。

### 从 H2 开始，不写 H1

```mdx
---
title: 'Rule of 72'
---

## What is the Rule of 72? ← ✅ 第一个标题是 H2
```

**不要写 H1**——`ArticlePage` 组件自动用 frontmatter 的 `title` 渲染 H1。
你也写 H1 就是双 H1，影响 SEO。

### 每篇至少 3 条站内链接

从每篇文章正文链向 **≥3 篇**本站相关文章（`check-content` 会对不足 3 条的
文章出 warning）。内链帮搜索引擎理解站点结构，也给新页面导权重；零内链的
文章是「孤岛页」，收录和排名都吃亏。链接要落在自然的语境词上，不要文末堆一排。

### 站内链接的写法

站内页面用**带尾斜杠的绝对路径**（`/guides/doubling-time-formula/`）——全站
`trailingSlash` 为 always。外链用完整 URL。非默认语言的正文内链必须带语言前缀
（`/ja/guides/.../`）——裸路径会静默跳到英文页。

### 支持的 Markdown 语法

- 标题（H2–H4，不跳级）
- 列表（有序 / 无序）
- 表格（GitHub Flavored Markdown）——**数字表格是本站的主力形态**
- 代码块（``` 语法高亮）
- 引用（`>`）
- 链接（站内带尾斜杠的绝对路径）
- 图片（`![alt](/images/articles/xxx.png)`）

### MDX 扩展

MDX 支持 JSX 组件，但本站刻意不引入 React 运行时——所有交互都走原生
`<details>` / `<dialog>` / 少量 vanilla JS 的 Astro 组件（见 `AGENTS.md` 的
架构约束）。理由与代价见 `AGENTS.md`。

---

## 从其他格式迁移文章

如果手上的文章用的是 JS 元数据写法（常见于 Next.js / MDX 项目）：

```mdx
export const metadata = {
  title: "Rule of 72",
  description: "...",
  category: "rules",
  date: "2026-12-16",
  tags: ["rule-of-72"]
};

## 正文从 H2 开始
...
```

本站用 YAML frontmatter，需要手动改成：

```mdx
---
title: "Rule of 72"
description: "..."
category: "rules"
date: 2026-12-16
tags: ["rule-of-72"]
---

## 正文从 H2 开始
...
```

**迁移步骤**：

1. 删除 `export const metadata = { ... };` 整块（连同末尾分号和空行）
2. 在文件最顶部加 `---` 包裹的 YAML frontmatter，字段一一对应
3. YAML 里字符串值用双引号包裹，数组用 `[...]` 语法，日期不加引号
4. 其余正文内容不变
5. 运行 `pnpm build` 验证 frontmatter 通过 Zod schema 校验

---

## 多语言文章

每种语言一个目录：

```
src/content/wiki/
├── en/rules/rule-of-72.mdx     → /rules/rule-of-72
└── ja/rules/rule-of-72.mdx     → /ja/rules/rule-of-72
```

### Fallback 行为

| 场景                                        | 行为                                                         |
| ------------------------------------------- | ------------------------------------------------------------ |
| 访问 `/ja/rules/rule-of-72` 且**有日文版**   | 显示日文                                                     |
| 访问 `/ja/rules/rule-of-72` 但**无日文版**   | **自动回退英文**（不 404），页面显示 "English fallback" 标记 |
| 访问 `/ja/rules/`（列表页）且**无日文文章**   | 显示空状态（**不回退英文**）                                 |

> 这种不对称是设计决策：详情页保证 URL 可达（不 404），列表页保证准确性
> （不展示没有的内容）。

> 当前站内只有英文内容。日语版接入时，`src/locales/ja.json` 与
> `src/content/wiki/ja/` 两处一起加——`pnpm check-i18n --strict-ui` 会检查
> locale 键与文章的双语配对。

---

## 文件命名规范

slug（文件名）= URL 最后一段：

```
src/content/wiki/en/rules/rule-of-72.mdx → /rules/rule-of-72
```

**规则**：

- 全小写
- 单词用连字符分隔（`rule-of-72`，不是 `ruleOf72` 或 `rule_of_72`）
- 不含特殊字符（`?:/`）
- 建议：与目标关键词一致（SEO）

---

## 新建文章脚手架

```bash
pnpm new-post
# 交互式输入：locale / category / slug / title
# 自动生成带 frontmatter 的 MDX 模板
```

批量：`pnpm bulk-new-posts`（CSV 驱动，见 `dtc-batch-articles` 技能）。

---

## 下一步

- [SEO 说明](./seo.md)
- [开发说明](./development.md)
- [工程契约](../AGENTS.md)
- 回到 [README](../README.md)
