---
name: dtc-adsense-audit
description: AdSense 申请前全站体检——按 Google 官方政策(计划政策/发布商政策/内容质量/抓取可达/隐私合规)逐项审计站点是否达到申请标准,已就位的项直接给证据,缺失的项逐项判定,输出 Pass/Fail/Unknown/N/A 完整表格 + Blocker/High/Medium 分级裁决。触发词:adsense 审计 / 能不能申请 adsense / 被拒了帮我看下 / 申请前自查 / adsense audit / 过审。
---

# Doubling Time Calculator AdSense 申请前体检

回答一个问题：**这个站现在交申请，是过、是拒、还是白交？** 不凭感觉，逐项体检后给裁决。

## 核心规则

1. **Google 官方文档是唯一真相源**：[AdSense 计划政策](https://support.google.com/adsense/answer/48182)、
   [Google 发布商政策](https://support.google.com/admob/answer/6128543)、
   [网站质量指南](https://developers.google.com/search/docs)。体检前先刷新一遍官方文档
   （政策会变）；与本文冲突时，**官方文档赢**。
2. **体检不保证过审**——它排除的是「明知道会被拒还去交」的浪费；Google 的人工审核
   永远有主观成分。
3. **每项必须四选一**：`Pass`（有证据）/ `Fail`（有证据）/ `Unknown`（写明缺什么才能判）/
   `N/A`（写明为什么不适用）。不许抽样，不许「整体看起来没问题」。
4. **具体化**：说「正文只有结论没有推导」，不说「内容薄」；说「联系邮箱的域名
   未注册、邮件无法投递」，不说「联系信息不完整」。

## 已就位的项（直接核对，标 Pass）

| 项 | 证据在哪 |
|---|---|
| `public/ads.txt` 就绪授权行存在（注释态——未过审保持注释才是正确状态，占位 pub-ID 反而是无效数据行） | 过审后按文件内注释操作：填入发布商 ID、删行首 `#` 即生效 |
| 隐私政策 / 服务条款 / 版权 / 联系 / 关于 5 个法律页**正文内置**（非空壳路由），隐私页已含 Google AdSense 广告 cookie 披露段 | `src/components/layout/LegalContent.astro`；线上 `/privacy-policy/` 应有 "Advertising partners (e.g. Google AdSense)" 段 |
| 广告组件 env 门控，默认零广告零弹窗 | `PUBLIC_ADSENSE_*` 不填就不渲染——申请期天然干净 |
| 空分类列表页 noindex 且不进 sitemap | build 后查 `dist/sitemap*.xml` |
| sitemap 自动生成 + `pnpm check-links` 死链门禁 | CI 门禁 |
| 内链尾斜杠 + 语言前缀规范 | `pnpm check-content` |

**⚠️ 已知缺口（体检时主动提）**：仓库不带 `public/robots.txt`——Cloudflare Pages
默认对 Googlebot 放行，这本身不是问题；但**如果自己加过 robots.txt，必须确认没挡
`Mediapartners-Google` 和 `AdsBot-Google`**，挡了 = 广告抓取失败，典型 Fail 项。

## 逐项判定清单（体检重点）

### A. 资格与所有权

- **AD-01 自有域名**：是自定义域名，还是 `*.pages.dev`？（后者基本过不了审）
  **且域名必须真的已注册**——MX / NS 查得到才算数。用 `nslookup -type=NS <domain>`
  与 RDAP 交叉验证；查不到的域名，后面所有项都不用看了。
- **AD-02 所有权信号**：站点能验证所有权（GSC / DNS / meta），且页面上看得出
  「谁在运营」（关于页 / 联系页有真实内容，不是占位文字）。
- **AD-03 联系方式可达**：联系邮箱的域名与站点域名一致，且该域名能收信。
  一个收不到信的联系地址 = 人工审核时的硬伤（证明不了站方可联系）。

### B. 内容质量（最高频拒因）

- **AD-04 篇数**：数 `src/content/wiki/en/` 下非 draft 的 `.mdx` 文件，**≥15 篇**
  （15–20 篇起申，与 `docs/ads.md` 口径一致）。
- **AD-05 原创性**：抽读 3–5 篇，判断是「自己的推导与例证」还是「抓取摘要 / 换词复写」。
  给出抽读的文件路径和判断依据。
- **AD-06 内容深度**：抽读页是否覆盖搜索意图（有公式推导 / 数据表 / 边界条件），
  还是三五句话凑数。**数学工具站尤其要看有没有真实算例**——只有结论没有算例的
  页面没有专业深度。
- **AD-07 数字可信度**：抽读页里的数值是否都能由 `src/lib/doubling.ts` 复现。
  这是本站的护城河：能不能当场打开源码核算是可信度信号，也是拒审风险的反面。
- **AD-08 时效性**：`scenarios` 页的 `lastModified` 是否在合理窗口内（跑
  `pnpm refresh-audit` 看 P1）。过期的场景数字 = 专业性直接判负。
- **AD-09 语言一致性**：正文是否通顺、术语一致、有没有机翻痕迹。
- **AD-10 分类结构**：4 个分类（tools / rules / scenarios / guides）下都有真实
  文章（空分类列表页虽 noindex，但导航里挂着空分类 = 站点未完成信号）。

### C. 技术与抓取

- **AD-11 死链**：`pnpm check-links` 全绿（先 build）。
- **AD-12 构建健康**：`pnpm build` 全绿（schema 合法 = 无烂 frontmatter）。
- **AD-13 sitemap 可达**：build 后 `dist/sitemap.xml` 存在，抽 3 个 URL 实测 200。
- **AD-14 无登录墙**：文章 URL 无痕浏览器直接可读（无付费墙 / 登录墙 / POST-only）。
- **AD-15 robots.txt**（若存在）：不挡 `Mediapartners-Google` / `AdsBot-Google` /
  `Googlebot`。

### D. 体验与信任

- **AD-16 导航可用**：顶部导航 + 分类页能走到每篇文章，不靠 sitemap 猜 URL。
- **AD-17 无欺骗性交互**：无误导下载按钮、强制重定向、恶意弹窗。
- **AD-18 内链健康**：抽读文章 ≥3 条站内链。

### E. 隐私与合规

- **AD-19 隐私政策披露完好**：已内置 AdSense 广告 cookie 披露，**默认 Pass**；
  仅当自行改写过 `LegalContent.astro` 或线上 `/privacy-policy/` 渲染结果缺
  "Advertising partners" 段时才复查。
- **AD-20 无误导性金融表述**：页面是否明确声明「估算、不构成投资建议」？
  金融类站点的合规重点——涉及收益 / 通胀 / 债务的数字必须带口径与免责说明。
- **AD-21 版权**：站内图片来源合规（`pnpm gen-covers` 生成的封面没问题；自己抓的
  图注意授权，标 Unknown 提醒即可）。

### F. 申请时机（不是政策，是成功率）

- **AD-22 排名状态**：核心词还没进前两页时，交申请不亏（审核与排名无关），但
  **通过后别立刻全量开广告**（见 `docs/ads.md` 时机章）。
- **AD-23 被拒史**：若本次是「被拒后复审」，必须先拿到 Google 给的拒因原文，
  逐条映射到上面的项；没有拒因就盲改 = Unknown。
- **AD-24 广告 / 联盟密度**：申请期站内不应已有其他联盟链接堆积
  （`src/config/affiliates.ts` 若非空，提醒申请期先清空）。

## 工作流

1. **定场景**：申请前体检 / 被拒后复审 / 已过审的合规巡检。被拒后复审必须先要拒因原文。
2. **收证据**（全部用仓库命令，不许口头判断）：
   - `ls src/content/wiki/en/**/*.mdx` 数篇数（排除 `draft: true`）
   - `pnpm refresh-audit` 看时效性 P1
   - `pnpm check-numbers && pnpm build && pnpm check-links` 看技术项
   - 抽读 3–5 篇正文 + 线上 `/privacy-policy/` 正文
   - 浏览器 / curl 实测 sitemap 里的 3 个 URL
3. **逐项判定**：24 项 AD-* 全部四态之一。已就位的项标 Pass 时引用上表证据位置。
4. **出报告**：
   - 裁决：**Ready** / **Not ready** / **Ready after fixes**（有 Blocker 修完才 Ready）
   - 发现按 Blocker → High → Medium 排序；每条 = 项编号 + 问题 + 证据 + **精确修法**
     （精确到文件和命令）
   - 文末附完整 24 项表格（状态 + 证据 + 下一步）
5. **完整性门**：收尾时数一遍——报告里的项数 < 24 就是没做完，补齐再给裁决。
   **Blocker 未清零时，不许建议用户去交申请。**

## 严重度参考

| 级别 | 含义 | 例 |
|---|---|---|
| Blocker | 大概率直接被拒或违反硬政策 | 域名未注册、篇数 <15、正文纯抓取、无隐私政策、robots.txt 挡广告爬虫 |
| High | 显著拉低过审率 | 场景页数字过期、联系邮箱无法投递、关于页空壳 |
| Medium | 建议申请前顺手修 | 内链不足、单分类下篇数失衡 |

## 致谢

本技能的审计框架（逐项四态判定 + Blocker 分级 + 完整性门）受
[yantoumu/adsense-site-auditor-skill](https://github.com/yantoumu/adsense-site-auditor-skill)
启发（未复制其文本）；全部政策依据来自 Google 公开文档，清单本身为本站特化重写。
