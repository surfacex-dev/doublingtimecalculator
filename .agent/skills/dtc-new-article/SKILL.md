---
name: dtc-new-article
description: 从用户提供的素材（口述要点、笔记、原始数据、PDF 摘录、视频字幕）直接生成一篇符合本站 schema 的 MDX 文章页，自动填 frontmatter（title/description/category/tags/summary/faq），写完后自动跑校验。触发词：写文章 / 生成页面 / 帮我把这些内容做成页面 / new article / 生成一篇指南。
---

# Doubling Time Calculator 新文章生成

把用户给的任何素材变成一篇**构建必过**的 MDX 页面。先读规范再动手：

1. 读 `docs/content-format.md`（frontmatter 字段表 + 正文规则）
2. 读 `src/content.config.ts`（Zod schema——构建时硬校验，不过就 build 失败）
3. 读 `src/config/navigation.ts` 的 `CONTENT_TYPES`（category 必须是这里的 key：
   `tools` / `rules` / `scenarios` / `guides`）
4. 读 `src/lib/doubling.ts`（**唯一计算模块**——正文里每一个数字都必须能由它复现）
5. 参考一篇同类文章对齐结构，如 `src/content/wiki/en/rules/rule-of-72.mdx`

## 铁律

1. **数字只有一个来源**。正文里出现的任何年限、倍数、对数结果，都必须与
   `src/lib/doubling.ts` 的输出一致（`pnpm check-numbers` 会逐条复核）。
   看到 "9.01 years" 这种精确到两位的值，先去 `src/lib/doubling.ts` 确认它的
   计算路径，再写进正文——**不要从记忆或从别处抄**。
2. **不许编造数据**。素材里没有的实测数据、引用、来源一律不写；需要引用权威
   口径时，注明它是哪类口径（例如"按 CPI 口径"），而不是伪造一个精确数字。
3. **每篇都要有增量**。动手前先看 `src/content/wiki/en/` 同目录已有文章，不要
   覆盖、也不要换个标题重写同一件事。已有文章覆盖不到的角度才值得新开一篇。
4. **未完成即 `draft: true`**。写完但没核过数字/事实的，frontmatter 标
   `draft: true`（生产构建会跳过），人工确认后再改 `false`。
5. **内链指向真实存在的页面**。站内链接以 `/` 结尾，且必须能在
   `src/content/wiki/en/<category>/` 找到对应 slug；每篇至少 3 条内链。
6. **frontmatter 硬约束**：`title` ≤ 80 字符；`description` 40–165 字符；
   `summary` 是 40–60 词的直接答案（schema 上限 400 字符）。
7. **`faq` 可选但推荐**。填了就同时渲染成可见 `<details>` 块和 FAQPage JSON-LD
   ——两处内容必须逐字一致（Google 结构化数据政策：不得标记不可见内容）。

## 工作流

### Step 0 — 素材是视频时，先取字幕

字幕是**素材不是成文**——口语流水账必须重构成问题式 H2 + 直答结构，不许整段照搬。

**拿字幕（三选一，按依赖从少到多）：**

1. 用户直接粘贴字幕/文字稿（零依赖，优先要）
2. `yt-dlp --skip-download --write-subs --write-auto-subs --sub-langs "en.*" -o "transcript" "<视频URL>"`
   （产出 `transcript.*.vtt`，时间戳行自己剥；`yt-dlp -j "<URL>"` 顺带拿标题/频道名）
3. `pip install youtube-transcript-api` 走 Python API（手动字幕优先、自动生成兜底）

**两条红线（不满足不许转正）：**

- **事实红线**：视频作者口播的任何数值一律视为**未验证素材**，成品必须
  `draft: true`，人工核对后才转正；查不到就删，宁缺毋假。
- **版权红线**：转写**自己的**视频最干净；拿**别人的**视频字幕成文属于演绎内容，
  有 DMCA 与重复内容风险——他人视频只做事实参考，正文必须完全重写。

### Step 1 — 判断页面类型（按搜索意图）

| 用户素材特征 | category | 页面形态 |
|---|---|---|
| 计算器/速算器/查表工具 | `tools` | 表格为主 + 可交互计算器入口 |
| 某个法则、公式、近似法 | `rules` | 公式 + 适用区间 + 与邻近法则对比 |
| 现实场景（债务、通胀、薪资、FIRE、人口） | `scenarios` | 场景数字 + 公式套用 + 边界条件 |
| 概念解释、方法论、对比 | `guides` | 问题式 H2 + 每节首段 40–60 词直答 |

### Step 2 — 写 frontmatter（硬规则）

- `description`：**40–165 字符**，build 会失败短于 40
- `title`：≤80 字符，包含用户真正会搜的词
- `date` / `lastModified`：ISO 日期（YYYY-MM-DD）
- `summary`：40–60 词直答句（会成为 Quick Answer 卡 + AI 搜索摘要候选）
- `tags`：3–5 个，复用已有 tag（跑 `grep -r "tags:" src/content/wiki/en/` 看现有词）
- 未核实的素材加 `draft: true`（dev 可见，build 排除）

### Step 3 — 写正文（硬规则）

- **不写 H1**——H1 由 title 渲染；第一个标题必须是 H2
- H2 用问题式（"How long does it take to double at 8%?"）
- 每个 H2 后第一段直接回答（40–60 词），再展开
- 数字用 Markdown 表格或行内公式（移动端可横滑、AI 可解析）
- 提示/警告用 `<Callout type="warn|tip">`，折叠细节用 `<Accordion title="...">`
  （均 import 自 `~/components/mdx/`）
- 站内页面链接必须**带尾斜杠**（`/guides/doubling-time-formula/`）——全站
  `trailingSlash` 为 always
- 非默认语言的正文内链必须带语言前缀（`/ja/guides/.../`）——裸路径会静默跳到英文页
- 图片（可选）：`pnpm gen-covers` 生成品牌封面，放 `src/assets/covers/`，
  frontmatter `image` 写相对路径；没有封面时页面用默认 hero 图，不算错误

### Step 4 — 自检（必须执行）

```bash
pnpm check-content     # H1/alt/跳级/尾斜杠 lint
pnpm check-numbers     # 数字不漂移：正文数字 vs src/lib/doubling.ts
pnpm build             # Zod schema + 全站构建，任何 frontmatter 错误在这里暴露
```

三个都过才算完成。红了就修到绿，不要留给用户。

### Step 5 — 汇报

告诉用户：文件路径、预览方式（`pnpm dev` + URL）、建议补充项（封面图 / 翻译版）。

## 反面例子（本站最常见的翻车点）

- **把 Rule of 72 的误差说反了**：Rule of 72 在 8% 附近最准，Rule of 70 在低利率
  更准（2% 时 Rule of 70 更接近精确解）。写之前先查
  `src/content/wiki/en/rules/rule-of-72-vs-70.mdx` 的结论。
- **连续复利与离散复利混用**：本站的"精确倍增时间"默认按离散复利
  `T = ln2 / ln(1+r)`；连续复利 `T = ln2/r` 只是对照口径，别写成主答案。
- **名义 vs 实际收益率混用**：通胀场景用实际收益率，并把口径标清楚。
- **"翻倍需要 72/r"当成精确答案**：72 是速算常数，不是推导结果。
- **凭印象写两位小数**：所有两位小数的年限都必须能在 `src/lib/doubling.ts` 里
  找到对应的计算路径。

---

> **致谢**：视频源工作流（Step 0）的管线形状（字幕 → 结构化提取 → 页面草稿）与提取
> 字段设计参考 [kennyzir/7deer_skills](https://github.com/kennyzir/7deer_skills/tree/main/youtube-content-gen)（MIT）的
> youtube-content-gen 技能；已按本站内容层契约重写（MDX + frontmatter，非代码生成），
> draft 门禁与 check-content / check-numbers / build 产线为本站自有。
