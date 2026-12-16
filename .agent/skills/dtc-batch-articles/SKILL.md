---
name: dtc-batch-articles
description: 从用户给的关键词清单批量生成一批符合本站 schema 的 MDX 内页：按搜索意图归类 → 生成 new-posts.csv → pnpm bulk-new-posts 批量建草稿 → 按统一提示词模板逐篇填充 → 全批验收。触发词：批量写文章 / 一次生成一堆 / 关键词清单生成页面 / batch articles。
---

# Doubling Time Calculator 批量内页生成

把一份关键词清单变成一批构建必过的 MDX 页面。单篇规范与 `dtc-new-article` 完全一致
——本技能只解决「批量」的产能与一致性。先读规范再动手：

1. `docs/content-format.md`（frontmatter 字段表 + 正文规则）
2. `src/content.config.ts`（Zod schema——构建时硬校验）
3. `src/config/navigation.ts`（category 必须是这里的 key）
4. `src/lib/doubling.ts`（正文数字的唯一来源）

## 工作流

### Step 1 — 意图归类（照抄 dtc-new-article 的分类表）

用户给的关键词清单（每行一个搜索词），先逐行判断搜索意图：

| 关键词特征 | category 建议 | 页面形态 |
|---|---|---|
| calculator / 计算器 / 查表 / how long | `tools` | 表格为主 + 可交互计算器入口 |
| rule of 72 / rule of 70 / formula / 公式 | `rules` | 公式 + 适用区间 + 与邻近法则对比 |
| debt / inflation / salary / fire / population / 场景 | `scenarios` | 场景数字 + 公式套用 + 边界条件 |
| how to / 怎么 / 教程 / 方法论 / 对比 | `guides` | 问题式 H2 + 每节首段 40–60 词直答 |

清单里意图不明的词**列出来问用户**，不要猜。

### Step 2 — 生成清单文件 `new-posts.csv`

- 列：`locale,category,slug,title,description`（description 可后补，脚本会写 TODO 占位）。
- slug 规则：小写、连字符（`bulk-new-posts` 会自动规范化并报告改动）。
- title ≤80 字符，包含用户真正会搜的词。
- 先跑 `pnpm bulk-new-posts --dry-run` 看计划（已存在的文件会被跳过，绝不覆盖），
  确认后去掉 `--dry-run` 真实写入——全部是 `draft: true` 草稿，不会进 build。

### Step 3 — 按统一提示词模板批量填充正文

**不要每篇临时想结构。** 每类意图用同一份固定结构，逐篇填素材：

- 通用骨架（所有意图）：
  1. 首个 H2 = 该关键词的问题式改写（"How long does it take to…?"）
  2. 每个 H2 后第一段 40–60 词直答（Quick Answer / AI 摘要候选）
  3. 数字进 Markdown 表格，步骤用有序列表；**每个数字必须能由
     `src/lib/doubling.ts` 复现**
  4. 至少 3 条内链指向**真实存在**的相关文章（`pnpm build` 后 `pnpm check-links` 验证），
     无合适页面就不加
  5. frontmatter 硬规则同 dtc-new-article：description 40–165 字符、
     summary 40–60 词直答、tags 复用已有词汇表、不写 H1
  6. 非默认语言正文里的站内链接必须带语言前缀——裸路径会静默跳到英文页
- `tools` 页额外：明确说明这个计算器算的是什么、输入什么、结果怎么读
- `rules` 页额外：给出法则的适用区间 + 与最近邻法则的对比（读者最常问的）
- `scenarios` 页额外：写清口径（名义/实际、离散/连续），并注明数字的时效
- **同批反重复**：同一批文章之间，开头句式、小节命名、表格列头不允许模板化复用
  ——每篇从关键词本身的问法出发组织语言

### Step 4 — 全批验收（必须执行）

```bash
pnpm check-content     # H1/alt/跳级/尾斜杠 lint
pnpm check-numbers     # 数字不漂移
pnpm build             # Zod schema + 全站构建
pnpm check-links       # 死链硬门禁（build 之后）
```

任何一篇失败就修复后重跑，四个命令全绿才算完成。然后把「仍是 draft、素材不足待补」
的篇目列成清单告诉用户。

## 坑位提醒（必读，违反即废稿）

1. **批量 ≠ 灌水**：每篇必须独立地回答一个真实搜索问题。清单里没有素材支撑的词，
   宁可不做，或 `draft: true` + 标注「待补充」。
2. **禁止编造数字**：倍增年限、误差百分比、对数结果——没有 `src/lib/doubling.ts`
   支撑的数值一律不许写死，向用户要或改成公式表达。
3. **内链只指真实页面**：批量生成的内链最容易指向不存在的路径，
   `pnpm check-links`（build 后）是硬门禁。
4. **同批不复制句式**：批量最大的 SEO 风险是「同一模板换名词」被判定 doorway
   pages——用 Step 3 的反重复规则。
5. **draft 转正逐篇决定**：批量建出来的全是 draft，由用户逐篇确认素材真实后翻正，
   不要整批一把梭。
