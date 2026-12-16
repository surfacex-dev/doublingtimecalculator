# SEO 工程化

> Doubling Time Calculator 的 SEO 设计原则：**填好内容，SEO 标签由构建流程自动生成**。
>
> 文章写好 frontmatter，首页改好 en.json，构建时自动产出 title / 结构化数据 / sitemap / 多语言 alternate 链接。

---

## 自动生成的 SEO 要素

| 要素                                       | 哪里生成                   | 数据来源                                     |
| ------------------------------------------ | -------------------------- | -------------------------------------------- |
| `<title>`                                  | `BaseLayout.astro`         | 各页面的 title prop                          |
| `<meta description>`                       | `BaseLayout.astro`         | 各页面的 description prop                    |
| `og:title` / `og:description` / `og:image` | `BaseLayout.astro`         | 同上 + image prop                            |
| `twitter:card`                             | `BaseLayout.astro`         | 自动 summary_large_image（文章页）或 summary |
| Organization JSON-LD                       | `BaseLayout.astro`（全站） | `src/config/site.ts`                         |
| WebSite JSON-LD                            | 首页 `index.astro`         | `site.ts`                                    |
| Article JSON-LD                            | `ArticlePage.astro`        | 文章 frontmatter                             |
| BreadcrumbList JSON-LD                     | `ArticlePage.astro`        | 文章 + 分类                                  |
| ItemList JSON-LD                           | `ListPage.astro`           | 分类下所有文章                               |
| FAQPage JSON-LD                            | 首页（可选）               | `en.json` 的 `home.faq.items`                |
| hreflang alternates                        | `BaseLayout.astro`         | 遍历 `routing.locales`                       |
| sitemap.xml                                | `@astrojs/sitemap`         | 自动扫描所有页面                             |
| robots.txt                                 | `src/pages/robots.txt.ts`  | 含 sitemap 链接                              |
| canonical URL                              | `BaseLayout.astro`         | `SITE_URL` + 当前路径                        |

---

## 各页面的 SEO 产出

### 首页

```html
<title>Doubling Time Calculator - Rule of 72, Exact Doubling Time & Inflation-Adjusted Results</title>
<meta name="description" content="..." />

<!-- JSON-LD -->
<script type="application/ld+json">
  { "@type": "Organization", "name": "...", "url": "...", "logo": "..." }
</script>
<script type="application/ld+json">
  { "@type": "WebSite", "name": "...", "url": "...", "potentialAction": {...} }
</script>
<script type="application/ld+json">
  { "@type": "FAQPage", "mainEntity": [...] }
</script>
```

**title 来自**：`en.json` 的 `home.meta.title`（独立配置，不复用文章格式）。

### 列表页（如 /rules）

```html
<title>All Doubling Rules — Doubling Time Calculator</title>

<script type="application/ld+json">
  {
    "@type": "ItemList",
    "name": "All Doubling Rules",
    "itemListElement": [
      { "position": 1, "name": "Rule of 72 Explained", "url": "..." },
      ...
    ]
  }
</script>
```

**title 来自**：`en.json` 的 `overview.<category>.overviewTitle`（`tools` / `rules` / `scenarios` / `guides`）。

### 文章页（如 /rules/rule-of-72）

```html
<title>Rule of 72 Explained - Exact Doubling Time and Error — Doubling Time Calculator</title>
<meta property="og:type" content="article" />
<meta property="og:image" content="https://doublingtimecalculator.net/images/hero.webp" />
<meta name="twitter:card" content="summary_large_image" />

<script type="application/ld+json">
  {
    "@type": "Article",
    "headline": "...",
    "datePublished": "...",
    "dateModified": "...",
    "author": { "@type": "Organization" },
    "publisher": { "@type": "Organization" }
  }
</script>
<script type="application/ld+json">
  {
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "position": 1, "name": "Home" },
      { "position": 2, "name": "All Doubling Rules" },
      { "position": 3, "name": "Rule of 72 Explained" }
    ]
  }
</script>
```

**数据来自**：文章的 frontmatter（title / description / image / date / lastModified）。

> **JSON-LD 类型参考**：[schema.org](https://schema.org/)（[Organization](https://schema.org/Organization) / [WebSite](https://schema.org/WebSite) / [Article](https://schema.org/Article) / [BreadcrumbList](https://schema.org/BreadcrumbList) / [ItemList](https://schema.org/ItemList) / [FAQPage](https://schema.org/FAQPage)）、[Google 结构化数据入门](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data)

---

## hreflang 多语言链接

每个页面 `<head>` 自动注入所有语言版本的 alternate：

```html
<link rel="alternate" hreflang="en" href="https://domain/rules/rule-of-72/" />
<link rel="alternate" hreflang="ja" href="https://domain/ja/rules/rule-of-72/" />
<link rel="alternate" hreflang="x-default" href="https://domain/rules/rule-of-72/" />
```

`x-default` 指向英文版（默认语言）。

> **参考**：[Google 多语言版本指南](https://developers.google.com/search/docs/specialty/international/localized-versions)（hreflang + x-default 用法）、[Astro i18n 文档](https://docs.astro.build/en/guides/internationalization/)

---

## sitemap 生成规则

**核心原则**：sitemap 只包含**实际存在的 MDX 文件**对应的 URL，**禁止**从硬编码数组生成。

```
构建时：
1. @astrojs/sitemap 扫描所有已生成的静态页面
2. 为每个页面生成 <url> 条目
3. 自动加 hreflang alternate（基于 astro.config.ts 的 i18n 配置）
4. 输出 dist/sitemap-0.xml + dist/sitemap-index.xml
```

**为什么不能硬编码**：列表页的卡片数据（en.json 里的 highlights）可能包含尚未写成文章的条目。如果 sitemap 从卡片数组生成，会产生指向 404 的 URL，损害 SEO。

> **参考**：[sitemaps.org 协议规范](https://www.sitemaps.org/protocol.html)、[Google sitemap 指南](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview)

---

## og:image 绝对路径（强制）

社交平台抓 OG 图要求**绝对路径**：

```html
<!-- ✅ 正确 -->
<meta property="og:image" content="https://domain.com/images/hero.webp" />

<!-- ❌ 错误（相对路径，社交平台抓不到） -->
<meta property="og:image" content="/images/hero.webp" />
```

由 `SITE_URL` 环境变量拼接，**禁止硬编码域名**。

> **参考**：[Open Graph 协议（ogp.me）](https://ogp.me/)（og:image 必须是绝对 URL）、[Google 搜索结果摘要指南](https://developers.google.com/search/docs/appearance/snippet)

---

## SEO 检查清单（上线前）

```
□ title 50-60 字符，含核心关键词 + 站名
□ description 150-160 字符，含关键词 + CTA
□ 每页有且仅有一个 H1
□ H1-H4 层级正确，不跳级
□ og:image 是绝对路径，图片真实存在
□ sitemap.xml 可访问，URL 数 = 实际页面数
□ robots.txt 可访问，含 sitemap 链接
□ Google Rich Results Test 验证 JSON-LD 全通过
□ hreflang 覆盖所有语言，x-default 指向英文
□ 移动端适配正常
□ Lighthouse SEO 分数 ≥ 95
```

> **检查清单依据**：[Google title 标签指南](https://developers.google.com/search/docs/appearance/title-element)（title 长度建议）、[Google 搜索结果摘要指南](https://developers.google.com/search/docs/appearance/snippet)（description）、[Google 语义 HTML 指南](https://developers.google.com/search/docs/appearances/semantic-html)（H1 单一性、标题层级）、[MDN 标题元素](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements)

### 用 Google Rich Results Test 验证

1. 访问 https://search.google.com/test/rich-results
2. 输入你的页面 URL
3. 确认所有 JSON-LD 类型（Organization / Article / Breadcrumb / FAQ）都通过

---

## 提交 Google Search Console

1. 打开 https://search.google.com/search-console
2. 添加资源 → 选"网域"方式 → DNS 验证
3. 在 Cloudflare 加 TXT 记录 → 验证所有权
4. 提交 `sitemap-index.xml`（注意是 sitemap-index.xml，不是 sitemap.xml）
5. 等 24-48 小时看收录

> GSC 常见 bug：第一次提交失败可能有缓存，在 URL 末尾加斜杠 `/` 重新提交。

---

## AI 搜索时代：让内容被 AI Overviews / ChatGPT 引用

2025-2026 年 Google AI Overviews 导致出版商搜索流量普遍下降（问答型查询首当其冲——而"翻倍要多久""Rule of 72 准吗"正是问答型）。本站内置了应对这套打法的基础设施，你写作时按下面的规则做即可最大化被引用概率。

### 本站已内置的部分（自动生效）

| 能力 | 作用 |
|---|---|
| `summary` frontmatter + Quick Answer 卡片 | 40-60 词直答块，AI Overviews / featured snippet 抓取的最爱 |
| `llms.txt`（`/llms.txt`） | 给 ChatGPT/Perplexity/Claude 的站点内容索引，构建时自动生成 |
| `boss` frontmatter 数据卡 | 结构化键值对（HP/弱点/位置），AI 倾向引用结构化答案 |
| Article / FAQPage JSON-LD | 语义化结构，AI 爬虫仍解析（FAQ rich result 虽废弃） |
| sitemap `<lastmod>` | Google 唯一信任的调度字段，更新后重新抓取得更及时 |
| RSS feed（`/rss.xml`） | 内容分发的去中心化管道，配合聚合器/IFTTT 自动推送 |

### 写作规则（你需要做的）

1. **H2 用问题句式**：写 `## How do I beat Emberfang in phase 1?` 而非 `## 第一阶段打法`。用户的搜索词就是问题，AI 匹配问题标题。
2. **答案紧跟标题，40-60 词**：H2 下面第一段直接给答案，再展开细节。不要铺垫。
3. **用原生表格/有序列表呈现数据**：利率速查表、误差对照表用 Markdown 表格（本站已做移动端横滑优化），AI 解析表格的准确率远高于散文。
4. **每篇必填 `summary`**：这是你的"AI 摘要候选人"字段。
5. **时效内容标注日期**：会随市场环境变化的文章（如通胀校正说明、AdSense 政策类）保持 `lastModified` 更新——AI 引用偏好新鲜内容。

### 参考（公开权威来源）

- Google 官方：[优化生成式 AI 功能指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- [llms.txt 规范](https://llmstxt.org/)
- [Google Search Central 官方更新日志（What's New）](https://developers.google.com/search/updates)

---

## 外链策略（什么时候做、做多少、去哪找、怎么接）

站内 SEO 能做到 100 分，但外链（别的网站链接到你的站）是站外的事，只能靠运营。本章先校准预期和时机，再给出**去哪找外链、一条条怎么接**的完整操作清单——照做即可。

### 先校准预期：外链在新站期不是主矛盾

- 外链在 Google 排名因素里占约 **13%**（实操观察值）——重要，但不是最大头。
- **弱竞争新词期是特例**：一个新工具刚被搜起来时，所有人都是新站、都没有外链，这时**页面质量、产品体验、停留时长 > 外链**。实战中出现过外链个位数的站，排在几千条外链的老站前面——大家都在早期，比的是综合得分，谁先把内容和体验做好谁赢。

### 策略排序（按阶段）

1. **排名没起来前**：别死磕外链。把时间全部投进内容质量和页面体验（首版核心页写透、内链铺好、盯着 [deployment.md 的数据复盘指标](./deployment.md)）。
2. **排名起来了再补外链**：核心词进了前两页、增长放缓，这时候每一条外链才是雪中送炭。

### 渠道清单：去哪找外链

该补外链了，先看全景再动手。按「对你这个计算器站的匹配度 × 成功率」排序：

| 优先级 | 渠道 | 链接属性 | 成功率 | 一句话 |
| --- | --- | --- | --- | --- |
| ★★★ | Reddit 金融/数学版块答题 | nofollow 为主 | 高 | r/personalfinance、r/investing、r/math、r/askscience 里问"翻倍要多久"的人 |
| ★★★ | Stack Exchange（Math / Personal Finance / Biology）答题 | 可带链接 | 高 | 答案质量够硬就带引用链接,别导流 |
| ★★☆ | Quora 答题 | nofollow | 中 | 长尾问答仍有搜索流量 |
| ★★☆ | 同类计算器站换链 | dofollow | 中 | 找 DR 高一点的同类站互挂 |
| ★★☆ | Hacker News / Lobsters | dofollow | 中 | 工具类帖偶尔能捡到 |
| ★☆☆ | 工具目录收录 | dofollow | 低-中 | AlternativeTo 一类的计算器目录 |
| ★☆☆ | 断链替代（outreach） | dofollow | 中 | 找死链给替代,站长有真实动机修 |
| ★☆☆ | HARO 类记者询源 | dofollow | 低（数学/金融垂类询源少） | 顺手参与,别当主渠道 |
| 兜底 | 目录站/书签站批量发 | 混合 | 看站点 | 人肉先验证再批量,质量参差 |

> **nofollow 是什么**:HTML 里带 `rel="nofollow"` 的链接,Google 把它当「不背书」信号,权重传递大打折扣——但**真实用户会点、会记住你的站、会搜你的站名**,这些间接信号对排名有实打实的帮助。Reddit 与 Stack Exchange 的链接多为 nofollow,但它们带来的是**精准流量**,是新站最该先拿的东西。

### 逐个渠道怎么操作

#### 1. Reddit:回答问题式外链(首选,你的读者就在这)
1. 先潜水,看清各版块规则再发。有些版块禁止任何形式的自我推广,顶风上会被封号。
2. 搜"doubling time"、"rule of 72"、"how long to double money"这类词,找**没有好答案**的问题。
3. 在帖子里**先把问题解决完**——给出数字、说清假设。末尾再补一句"我做了个计算器,顺手可以试:链接"。
4. 频率控制:单版块每周 1-2 次带链接的回复,别在同一版块连续发。

#### 2. Stack Exchange(Math / Personal Finance / Biology)
1. 只在你能给出**比现有答案更好**的问题上回答——公式推导、边界情况、精度对比。
2. 回答里可以直接引用你的公式页面当作"推导出处",这是最自然的外链场景。
3. 个人简介放链接,正文只在真的相关时提一次。

#### 3. Quora
1. 搜 "how long does it take to double"、"rule of 72 accuracy" 等问题。
2. 写 800-1500 字的完整答案,不是软文。带一次链接即可。

#### 4. Hacker News / Lobsters
适合的工具类话题:"Show HN: 一个把翻倍时间算清楚的计算器"。讲清楚它解决了什么、跟现有工具的区别。HN 的读者对技术细节挑剔——把你怎么算的讲明白,这是加分项而不是风险。

#### 5. 同类站换链(DR 换链)
1. 用 Ahrefs Backlink Checker 找出同类站(其他翻倍计算器、复利计算器、Rule of 72 教程站)。
2. 找它们资源页里**有真实价值**的位置——"相关工具""延伸阅读"这类。
3. 提一个对双方都成立的编辑建议(补一条它们漏掉的率值、指出一个笔误),顺便附上你的站。
4. 不要群发同一封信。逐封改过。

#### 6. 工具目录收录
AlternativeTo、各类计算器目录、比较站。收录页给的是稳定但权重有限的链接——用来补长尾查询("doubling time calculator alternative")的覆盖面。

#### 7. 断链替代(outreach)
1. 用 Ahrefs Broken Link Checker 或搜索 `inurl:resources doubling time` 找资源页。
2. 找到指向失效页面的链接,给对方发一封邮件:指出死链,给出你的页面作为替代。
3. 站长有真实动机修——这条渠道的成功率通常高于纯请求收录。

#### 8. HARO 类记者询源
顺手参与。数学/金融工具的记者询源确实少,但一旦命中,链接质量很高。

#### 9. 批量发:目录站/书签站(兜底,谨慎)
人肉先验证前 20 个,再决定要不要放大。质量参差的目录站可能适得其反。

### 怎么验证外链真的生效（发出去 ≠ 有外链）

外链台账里有三种状态，**混在一起就会自己骗自己**：

| 状态 | 意思 | 怎么验证 |
| --- | --- | --- |
| 已提交 | 你把链接发出去了 | 只说明你动手了，什么都没证明 |
| 已公开 | 对方页面真的挂上了你的链接 | **打开那个公开页**，肉眼确认链接在；别信「提交成功」的回执 |
| 已收录 | Google 把那个公开页收进了索引 | `site:对方域名` 或 GSC 里能查到那个页面 |

「已公开」这一步还有两个暗坑，逐条核对渲染出来的 `<a>` 标签：

1. **最终 href 是不是你的直链**——链接先跳 `对方域名/out.php?id=123` 再 302 到你站的，是计数跳转链，权重传递和稳定性都打折扣；
2. **`rel` 属性是什么**——`nofollow` / `ugc` / `sponsored` 的链接不传递权重（但真实玩家点击、记住站名、回来搜站名的间接价值依然在，见上面渠道清单里的 nofollow 说明）。

最后一条**现实校准**：社区流传的「几百条免费外链清单」别高估——有开源项目把一份 743 条的清单逐条实测，**能免注册直接提交的只有 5.5%，两成已经死站**（部分还返回 200，内容早被改成垃圾页）。所以本节的建议从头到尾是「先人肉验证再动手」：清单只当线索，不当事实。

> **数据源推荐**：[yan-labs/yan-skills](https://github.com/yan-labs/yan-skills) 的 `backlink` 技能维护着一份机读的提交入口库（400+ 条，按「要不要注册/有没有验证码/要不要互链」分类，MIT 协议，每次实测后回写状态）。挑批量渠道前先翻它，能省掉大部分试错——本文不内置这份数据，因为外链站死活变化快，用最新版好过用快照。

### 免费工具箱

| 工具 | 用途 |
| --- | --- |
| [Ahrefs Backlink Checker](https://ahrefs.com/backlink-checker) | 免费查任意站的 DR 和前 100 条外链（找换链候选、看对手外链来源） |
| [Ahrefs Broken Link Checker](https://ahrefs.com/broken-link-checker) | 免费扫资源页死链（断链替代用） |
| [Hunter.io](https://hunter.io) | 按域名找站长邮箱，每月免费额度够个人用 |
| Google 搜索操作符 | `inurl:resources`、`inurl:links`、`"doubling time" calculator` 找资源页 |

### 多久做一次、做多少（节奏）

- **outreach 类**（换链/资源页/断链）：每周固定 1-2 小时，发 10-20 封**逐封改过**的邮件，别群发一模一样的文案
- **社区类**（Reddit/Stack Exchange/Quora）：融进日常——每天刷社区顺手答题，一周带 2-3 次链接足够（守住各版块的自我推广上限）
- **增长曲线**：每周新增 3-10 条是健康节奏；一个月暴涨几百条反而像买的（Google 对链接增速异常敏感，暴涨 = 作弊信号）

### 警告

**外链质量 > 数量。** 一条相关内容站的外链胜过一百条垃圾站。别买垃圾外链（群发外链、链接农场）——轻则无效，重则手动处罚，新站直接报废。

---

## Google 官方规范更新记录（2026）

> 摘自 [Search Central What's New](https://developers.google.com/search/updates)，只列对本站有影响的条目。上次同步：2026-08-22。

| 日期 | 更新 | 对本站的影响 |
|---|---|---|
| 2026-08-18 ~ 08-21 | **Spam update**（排名系统，全球多语言，[状态面板](https://status.search.google.com/products/rGHU1u87FJnkP6W2GwMi/history)） | 排名更新非文档更新。本站的防 spam 打法已合规：数字必须可从共享模块复算、`draft` 门禁、`AffiliateLink` 自动加 rel。无需代码改动，发版后观察 GSC 即可 |
| 2026-08-20 | **Preferred sources 文档**新增：站点可添加自定义交互按钮（AI Mode 引用来源展示） | AI Mode 会优先引用"preferred sources"。把一个主题做深做透（同一个公式、多个角度、可核对的数字）正是入选路径；自定义按钮需跟踪官方实现方式,暂无代码动作 |
| 2026-07-29 | GSC 新增 **社交/视频平台内容分析** | 若你在 YouTube/Shorts 发演示视频,可在 GSC 看平台内搜索表现;VideoObject JSON-LD 仍服务 Google Video 搜索 |
| 2026-07-24 | **Review snippet 指南**：未披露的激励好评（免费物品换好评）属违规 | 推荐类内容如含 affiliate，必须用 `AffiliateLink` 组件（自动 rel=sponsored + 站内披露）——本站已内置，写作时不要绕过它 |
| 2026-07-10 | **Canonicalization 故障排查文档**澄清（rel=canonical 与 301 混用等反模式） | 本站是纯静态、canonical 由 `BaseLayout` 统一输出，无混用问题；迁移旧域名时读该文档即可 |
| 2026-06-15 | **官方澄清 `llms.txt` 对 Google 搜索无影响**（不使用、无正负作用） | 保留 `/llms.txt`——它服务 ChatGPT/Perplexity/Claude 等 AI 助手（这些不遵循 Google 的表态），但对 **Google** 的 SEO 预期应为零。把它定位为"AI 搜索基础设施"而非 Google SEO 卖点，此定位仍然准确 |
| 2026-05-08 | **FAQ rich result 从 Google 搜索完全移除** | 本站的 FAQPage JSON-LD 仅剩结构化语义价值（AI 爬虫解析），**不再有任何 SERP 富展示收益**。保留成本低，暂不移除；若追求精简可删 `faqPageJsonLd` |
| 2026-03-02 | 图片选择澄清：**`og:image` 成为 Google 搜索选取图片的首选来源** | 本站 og:image 已是绝对路径 + 真实图片，每篇文章的 cover 图现在同时决定 Google 图片搜索展示——封面图质量变得更重要 |
| 2026-02 | **Discover core update** | Discover 流量波动属正常；本站的 E-E-A-T 基建（author JSON-LD、来源公开、可核对的数字）是对 Discover 的正确长期投入 |

---

## 本站的 SEO 资产

| 资产 | 位置 | 作用 |
|---|---|---|
| 分类列表页 | `/rules/`、`/guides/`、`/scenarios/`、`/tools/` | 每个分类都是独立索引面,承接不同查询意图 |
| 标签聚合页 | `/tags/<tag>` | 每篇文章的 tags 变成可收录的内链枢纽页,扩大长尾索引面 |
| `/recent` 页 | 全语言 | 承接"最新更新"类查询;配合 sitemap lastmod 提升回访 |
| `/llms.txt` | 根路径 | 给 AI 爬虫的站点摘要,服务 ChatGPT/Perplexity/Claude,不服务 Google |
| 速查表页 + PDF | `/cheat-sheet/`、`/downloads/doubling-time-cheat-sheet.pdf` | 可下载资产,天然带外链与引用 |
| Person JSON-LD | `src/config/authors.ts` 注册过作者的文章 | author 实体从 Organization 升级为 Person(E-E-A-T),支持 sameAs |
| Organization JSON-LD `sameAs` | 全站 | 指向公开源码仓库,把站点与代码绑成同一实体 |
| 内嵌计算器 widget | `/embed/` | 可被第三方嵌入,带自然外链 |

注意:FAQPage 富结果 Google 已于 2026-05-08 从搜索中完全移除,其价值仅在结构化信号(AI 爬虫解析),无 SERP 样式收益。

## 下一步

- [内容格式](./content-format.md) —— 怎么写一篇 MDX 页面
- [deployment.md](./deployment.md) —— 上线后的数据复盘指标
- [roadmap.md](./roadmap.md) —— 内容深化的优先级排序
- 回到 [README](../README.md)
