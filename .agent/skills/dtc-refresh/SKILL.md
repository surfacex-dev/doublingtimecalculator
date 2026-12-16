---
name: dtc-refresh
description: 内容新鲜度巡检——扫描全站 lastModified 超期的时效性文章(scenarios)、frontmatter 日期异常(缺 date / lastModified 早于 date)、sitemap 覆盖缺口，输出一份"该更新什么"的优先级清单。触发词：内容巡检 / 哪些文章过期了 / freshness check / 该更新什么。
---

# Doubling Time Calculator 内容新鲜度巡检

排名衰减的主因是内容过期。这个技能产出一份可执行的更新清单，**不修改任何文件**。

## 工作流

### Step 1 — 跑确定性审计脚本

仓库自带 `pnpm refresh-audit`（`scripts/refresh-audit.ts`，与 `auto-content` workflow
同一引擎）。规则与页面上的过期横幅**同源**（阈值都在
`src/lib/content-utils.ts` 的 `STALE_CATEGORIES` / `STALE_AFTER_DAYS`）：

- `scenarios` 分类的 `lastModified` 超过 365 天 → P1（这类页面引用了会随时间
  变化的现实数字：通胀率、债务 APR、人口增长率）
- frontmatter 缺 `date` 或日期不可解析 → P1（页面无法参与日期排序）
- `lastModified` 早于 `date` → P1（页面上的"最后更新"会说谎）
- `draft: true` 自动跳过

直接跑它，把输出作为报告基础：

```bash
pnpm refresh-audit
```

### Step 2 — 检查场景页的数字时效

`scenarios` 分类的页面引用了具体现实数字。对每篇问三件事：

1. 数字的**口径**写清楚了吗（名义 vs 实际、离散 vs 连续、CPI 还是其他指数）？
2. 数字还成立吗（例如"3% 年通胀"在今天的语境下仍然是合理的量级吗）？
3. 页面有没有说明"这是个示例参数，不是预测"？

口径不清 = 读者会把示例当承诺，这是本站最伤信任的一种错。

### Step 3 — 检查数字与计算模块是否仍一致

`pnpm check-numbers` 是数字不漂移的唯一保障，但它只覆盖脚本里登记的那些表。
本步骤补它没覆盖的：随机抽 3 篇 `rules` / `guides` 页，正文里的数值与
`src/lib/doubling.ts` 的公式是否一致（尤其 Rule of 70 vs 72 的对比表、
crossover 点 4.9% 这类结论）。发现不一致 → P0，改完同步跑 `pnpm check-numbers`。

### Step 4 — 输出清单（不改动文件）

按「流量价值 × 过期程度」排优先级，格式：

```markdown
## 更新优先级清单（YYYY-MM-DD）

| 优先级 | 文章 | 分类 | 距上次更新 | 问题 |
|---|---|---|---|---|
| P1 | scenarios/inflation-halving | scenarios | 412 天 | 引用的通胀率与口径已过期，横幅已触发 |
| P1 | guides/rule-of-72-vs-70 | guides | — | frontmatter 的 lastModified 早于 date |
```

每项给一句"更新动作建议"（例如"P1：重核通胀口径，改完 bump `lastModified`"）。

### Step 5 — 提醒自动机制

告知用户：超期文章页面上已自动显示 "possibly outdated" 横幅（构建时判断，
阈值同源），更新 `lastModified` 后横幅自动消失、sitemap `lastmod` 同步刷新。
