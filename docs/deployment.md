# 部署指南

> 把 Doubling Time Calculator 部署到 Cloudflare Pages，全程免费、零配置、无限带宽。
>
> 预计耗时：首次 15 分钟（含域名），熟练后 3 分钟。

---

## 当前部署状态

| 项目                                | 状态                                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| 域名注册                            | ✅ 已注册（Spaceship），NS 已指向 Cloudflare                                                   |
| Cloudflare zone                     | ✅ active                                                                                      |
| Pages 项目 `doublingtimecalculator` | ✅ 已创建并部署                                                                                |
| 线上地址                            | `https://doublingtimecalculator.net`（主域已生效）｜`https://doublingtimecalculator.pages.dev` |
| 邮件路由                            | ✅ 已启用，`support@` → `zwjsoft@gmail.com` 转发规则已生效                                     |
| Google 统计                         | ✅ GTM 容器 `GTM-W77VQDGG`（容器内已配 GA4）                                                   |
| **自定义域 DNS**                    | ✅ apex 与 www 都已指向 Pages（apex 200，`www` 308 → apex）                                    |
| IndexNow                            | ✅ key 文件在线（`/<key>.txt`），提交通道已验证（HTTP 200）                                    |

### ✅ 自定义域已生效（曾卡在 CNAME，这里保留修复方法）

Cloudflare Pages 的自定义域需要 zone 里有一条指向 `doublingtimecalculator.pages.dev`
的 CNAME。**Pages 不会自动创建根域的这条记录**（子域才会），所以缺它时域名会停在
`pending`，Pages API 报的是：

```
verification_data.error_message = "CNAME record not set"
```

现在 apex 与 `www` 都已指向 Pages：apex 直接 200，`www` 308 跳到 apex。若要重建
（例如换区域或迁移账号），两种补法，任选其一：

**A. Dashboard 点两下（最快）**

1. [Dash → doublingtimecalculator.net → DNS → Records](https://dash.cloudflare.com)
2. Add record → Type `CNAME` → Name `@` → Target `doublingtimecalculator.pages.dev`
   → Proxy status **Proxied** → Save
3. 再加一条：Type `CNAME` → Name `www` → Target 同上 → Proxied → Save

**B. 用 API Token 跑脚本（可重复执行）**

需要一把带 **Zone → DNS → Edit** 的 API Token：

```bash
export CLOUDFLARE_API_TOKEN=<token>
export CLOUDFLARE_ACCOUNT_ID=e8fff1e331e1c60adb6a2c5d666283af
pnpm setup-domain
```

脚本会注册域名、创建缺失的 CNAME，并打印每一步的结果；已有记录指向别处时它
**只报告不覆盖**。

> wrangler 的 OAuth token 拿不到 DNS 权限——它的 scope 列表里只有 `zone:read`，
> 没有 `dns:write`。所以必须单独建一把 API Token。

CNAME 建好后，证书签发 + DNS 传播通常几分钟。`pnpm setup-domain` 可以反复跑，
看状态从 `pending` 变成 `active`。

---

## 前提条件

- 一个 [GitHub](https://github.com) 账号（免费）
- 一个 [Cloudflare](https://cloudflare.com) 账号（免费）
- 本地已安装 Node.js 22+ 和 pnpm 11
- 已克隆本仓库并跑通本地构建（见 [开发说明](./development.md)）

> 🚨 **一个站只允许一个部署源——一个 git 仓库 + 一个部署入口。** 不要在两个目录
> （包括两个 AI 会话各开的目录）里同时开发同一个站再各自部署：它们会共用同一个
> Cloudflare Pages 项目，**谁后部署谁覆盖线上**，另一边的修复和文章会静默消失。
> 其他任何副本一律只读参考、绝不部署；有产出先并回唯一仓库再继续。

---

## 方式一：Cloudflare Pages Git 自动部署（推荐）

连一下 GitHub 仓库，之后每次 `git push` 自动构建部署。

### Step 1 — 推代码到 GitHub

```bash
cd <仓库目录>
git remote -v          # 确认 origin 指向 surfacex-dev/doublingtimecalculator
git push -u origin main
```

### Step 2 — 在 Cloudflare 创建 Pages 项目

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com)
2. 左侧菜单选 **Workers & Pages**
3. 点 **Create** → **Pages** → **Connect to Git**
4. 授权 Cloudflare 访问 GitHub（首次需要）
5. 选中 `surfacex-dev/doublingtimecalculator` 仓库
6. 点 **Begin setup**

### Step 3 — 配置构建

| 字段                       | 值                       |
| -------------------------- | ------------------------ |
| **Project name**           | `doublingtimecalculator` |
| **Production branch**      | `main`                   |
| **Framework preset**       | `Astro`（自动识别）      |
| **Build command**          | `pnpm build`             |
| **Build output directory** | `dist`                   |
| **Root directory**         | `/`（留空）              |

展开 **Environment variables (advanced)**，添加：

| 变量名                  | 值                                   | 说明                               |
| ----------------------- | ------------------------------------ | ---------------------------------- |
| `NODE_VERSION`          | `22`                                 | Astro 7.4 要求 ≥ 22.23.4           |
| `SITE_URL`              | `https://doublingtimecalculator.net` | 必须是最终域名，含 `https://` 前缀 |
| `PUBLIC_ADSENSE_CLIENT` | （你的 AdSense Publisher ID）        | 可选，留空则不显示广告             |

> ⚠️ **`SITE_URL` 必须含 `https://` 前缀**（不是裸域名）。Astro 把它当 URL 解析，
> 裸域名会让 build 报 `Invalid url`。它影响 sitemap、og:image、canonical 的所有
> 绝对 URL。

> 🔒 **域名还没注册也能先配**——但先把它设成 `https://doublingtimecalculator.pages.dev`
> 跑通流程，等域名就位后再改这一条并重新部署。`pnpm check-config` 会比对
> `SITE_URL` 的 host 与 `src/config/site.ts` 的 `domain`，两者不一致会直接报红。

#### wrangler.toml 接管警告

> 🚨 **重要：`wrangler.toml` 会接管 env 配置。** 本仓库根目录有 `wrangler.toml`，
> 里面声明了 `[vars]` 段。**当 wrangler.toml 存在时，Cloudflare dashboard 的
> Environment variables 会被完全忽略**
> （[官方文档](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)）。
> 所以你有两个选择：
>
> - **选项 A（推荐）：删掉 `wrangler.toml`**——`git rm wrangler.toml && git commit`，
>   然后 dashboard 的 Environment variables 就能正常工作。
> - **选项 B（保留）：改 `wrangler.toml` 的 `[vars]` 值**——把 `SITE_URL` 与要启用
>   的 `PUBLIC_ADSENSE_*` 改成你自己的，dashboard 不用配（配了也被忽略）。
>
> 如果你在 dashboard 配了 env 但 build 时拿不到（症状：组件不渲染、`process.env`
> 读不到），99% 是踩了这个坑。诊断方法：在 `astro.config.ts` 顶部加一行
> `console.log('ENV:', Object.keys(process.env).filter(k => k.startsWith('PUBLIC_')))`，
> push 后看 build 日志。

### Step 4 — 部署

点 **Save and Deploy**。Cloudflare 会：拉取代码 → 跑 `pnpm install` + `pnpm build`
→ 把 `dist/` 部署到全球 CDN。构建日志里看到 `Complete!` 就成功了。

### Step 5 — 访问站点

部署完成后拿到 `https://doublingtimecalculator.pages.dev`。

---

## 绑定自定义域名

**顺序铁律：先绑域名 → 再改 `SITE_URL` → 再部署。** 顺序反了的后果：谷歌先收录
`*.pages.dev` 临时域名，等正式域名生效要重新等收录，返工一天。

### Step 1 — 注册域名

`.net` / `.com` 都可以。Cloudflare Registrar 按成本价，Spaceship / Namecheap
略贵但支持支付宝。**注册完成后必须把 NS 指向 Cloudflare**——否则 Cloudflare
的 Pages 域名绑定不了，HTTPS 也签不出证书。

```bash
# 验证注册是否真的生效（NXDOMAIN = 没注册 / 还没生效）
nslookup -type=NS doublingtimecalculator.net
nslookup -type=SOA doublingtimecalculator.net
```

> 判定标准：**必须有 NS 记录**（不能只有 A 记录）。只有 A 记录通常是域名注册商
> 的 parking 页面。RDAP 可作交叉验证：
> `curl -s https://rdap.verisign.com/net/v1/domain/doublingtimecalculator.net`

### Step 2 — 在 Cloudflare 配域名

1. Pages 项目 → **Custom domains** → **Set up a custom domain**
2. 输入 `doublingtimecalculator.net`
3. Cloudflare 给你一条 **CNAME**：`doublingtimecalculator.net` → `<project>.pages.dev`
4. 去域名注册商后台把这条 CNAME 加上（或把 NS 整体切到 Cloudflare，更推荐）
5. 等 DNS 生效（几分钟到几小时）

### Step 3 — 更新 SITE_URL 并重新部署

- **删了 `wrangler.toml`**：Pages → **Settings** → **Environment variables**，
  把 `SITE_URL` 改成 `https://doublingtimecalculator.net`
- **保留了 `wrangler.toml`**：改 `wrangler.toml` 里 `[vars]` 的 `SITE_URL`，
  commit + push

然后触发一次重新部署（push 一个空 commit，或 dashboard 点 **Retry deployment**）。

> ⚠️ 这一步必做——否则 sitemap 里的 URL 还是 `*.pages.dev`，影响 SEO。
> `pnpm check-config` 会替你把关。

### Step 4 — HTTPS 自动生效

Cloudflare 自动签发 Let's Encrypt 证书。DNS 生效后等 5–15 分钟，`https://` 就能访问。
期间浏览器报证书错误（CN=`*.pages.dev`）是正常的，证书变 **Active** 后就好。

### Step 5 — 收编旧的 `*.pages.dev` 域名（绑完域名必做）

> **当前状态（2026-12-17）：两层都已生效。**
> - 方案 A（Bulk Redirect）已在 dashboard 手动配好：List `doublingtimecalculator`
>   + Rule `Bulk-Redirect`，`*.pages.dev` 全量 308 → 主域。四个参数全开。
> - 方案 B（主机级 noindex）随站点部署，作为兜底。
>
> 下面的说明保留作为 runbook，供规则被误删后重建。

绑完自定义域后 Cloudflare 不会自动停掉 `*.pages.dev`——它仍然 200 直接出内容，
和主域并行同内容。Google 会把主域判成「重复页」，**canonical 继续留在老的
pages.dev 上**：收录、排名、点击全都不迁移。

实测（2026-12-16）本站的三个 host 状态：

| Host                                      | 状态           | 说明                                                |
| ----------------------------------------- | -------------- | --------------------------------------------------- |
| `doublingtimecalculator.net`              | 200            | 规范主域，canonical 自指                            |
| `www.doublingtimecalculator.net`          | **308** → apex | Cloudflare 自动加的 www 规范化                      |
| `doublingtimecalculator.pages.dev`        | **200**        | ⚠️ 与主域**字节级完全相同**（md5 一致）             |
| `<hash>.doublingtimecalculator.pages.dev` | 200            | 部署别名，Cloudflare 自动加 `X-Robots-Tag: noindex` |

> 注意 `www` 的 308 是 Pages 自带的规范化，**不代表 pages.dev 也被收了**——
> pages.dev 仍然是 200 且可索引。

#### 方案 A（推荐）：账户级 Bulk Redirect → 308

`public/_redirects` **解决不了**这个问题：Pages 的 `_redirects` 源只能是**路径**，
不能是域名（官方文档把 "Domain-level redirects" 列为不支持）。写成
`https://x.pages.dev/* https://example.com/:splat 301` 会被解析器接受，然后
**永远不匹配**——一条看起来活着、实则什么都不做的规则。而且它对所有域名生效，
会把主域也带进无限重定向。

官方做法是用 **Bulk Redirects**（账户级配置，不碰站点代码）。`pages.dev` 这个
zone 属于 Cloudflare，本账户无法往里面写规则；Bulk Redirects 是账户级的，
正好绕开这一点。

**用脚本建（推荐，一条命令）**：

```bash
pnpm setup-pages-dev-redirect            # 默认 308
pnpm setup-pages-dev-redirect -- --status 301   # 或 301
pnpm setup-pages-dev-redirect -- --dry-run      # 只打印计划，不改动
```

脚本做三件事，缺一不可：

1. 创建 Bulk Redirect List（`kind=redirect`）
2. 写入条目：`doublingtimecalculator.pages.dev` → `https://doublingtimecalculator.net`，
   四个参数全开（`include_subdomains` / `subpath_matching` /
   `preserve_query_string` / `preserve_path_suffix`）
3. **创建引用该列表的 Bulk Redirect Rule**（`http_request_redirect` 阶段入口
   ruleset）——只建列表不建规则，重定向是**不生效**的

> 脚本要求 token 有账户级权限：**Bulk URL Redirects → Edit**、
> **Account Filter Lists → Edit**、**Account Rulesets → Edit**。
> 账户级 token 在界面上显示为 `Mass URL Redirects Write` /
> `Account Rule Lists Write`。仓库里现有的 deploy token 只有 Pages 权限，
> 跑这个脚本会 403 并把缺哪个权限直接打出来。
>
> 不想改 token 权限的话，走下面的方案 B，或者直接在 dashboard 上手点三步。

**dashboard 手点**：Bulk Redirects → 创建列表 → 加条目（源 `doublingtimecalculator.pages.dev`，
目标 `https://doublingtimecalculator.net`，状态 `301`，四个参数全开）→ 回到主页
创建一条 Bulk Redirect Rule 引用该列表 → 保存并部署。

验证（期望 308 + Location 指向主域）：

```bash
curl -sI https://doublingtimecalculator.pages.dev/ | grep -i location
# location: https://doublingtimecalculator.net/

# 部署别名也要一起跳（Include subdomains 的作用）
curl -sI https://73b8a2c2.doublingtimecalculator.pages.dev/ | grep -i location
```

> 308 与 301 对 Google 完全等价，都是永久信号。308 的唯一区别是保留请求方法
> （POST 不会退化成 GET）。本站是纯静态站，没有 POST 表单，**用 308 或 301 都
> 行**——上面脚本默认 308，跟 `www` → apex 的现有行为保持一致。

#### 方案 B（仓库内，已生效）：`_headers` 主机级 noindex

`public/_headers` 里已经加了两条**主机级**规则（Cloudflare 官方文档写法，
`:project` / `:version` 是 Pages 占位符）：

```
https://:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow

https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow
```

这是方案 A 的**兜底**：Bulk Redirects 配在 dashboard 里、不在本仓库，别人
误改或回滚时它会跟着消失；而这两条规则随站点一起部署，永远在线。缺了跳转时，
重复 host 至少**不会被收录**，代价是排名留在主域而不是被劈成两半。

> 作用域必须精确到 host：写成 `/*` 会把**主域也标成 noindex**，线上站会直接
> 掉出搜索结果。`tests/pages-dev-redirect.test.ts` 专门锁住了这一点。

#### 两条一起用

方案 A 负责**权重传递**（301/308 把链接权重搬到主域），方案 B 负责**兜底**
（跳转没了也不会被索引）。两者不冲突：跳转在请求进入 Pages 之前就发生了，
`_headers` 根本不会被读到。

> 旧地址的收录收敛需要几天到两周（Google 顺着 301 重新归并），之后 GSC 网址检查
> 里的 canonical 应显示主域。

---

## 方式二：Wrangler CLI 部署

适合不想连 GitHub、或想在 CI/CD 里控制部署的场景。

```bash
pnpm add -g wrangler
wrangler login

pnpm build
wrangler pages deploy dist --project-name=doublingtimecalculator
```

首次会问是否创建项目，选 yes。之后每次部署就一行命令。

### 方式二之一：GitHub Actions 部署（本站实际使用的路径）

本站的 Pages 项目是 **Direct Upload** 模式（无法转成 Cloudflare 的 Git 集成），
所以部署走仓库里的 `.github/workflows/deploy.yml`：质量门禁 → build →
`wrangler pages deploy`。它需要两个仓库配置：

- Repository **variable** `CLOUDFLARE_ACCOUNT_ID` = `e8fff1e331e1c60adb6a2c5d666283af`
- Repository **secret** `CLOUDFLARE_API_TOKEN` = 一把带
  **Account → Cloudflare Pages → Edit**（Account Resources 含上面的账号）的 token

> Cloudflare 现在用带前缀的新版 token 格式：`cfut_` / `cfat_` / `cfk_` + 40 位
> 主体 + 8 位校验和 = **53 个字符**，尾部校验和意味着**错一个字符整个 token 就
> 失效**，API 只回一句 `Invalid API Token (code 1000)`。所以不要往 GitHub 的
> 网页表单里手打/粘贴——让脚本从文件读、再用 stdin 写进 secret：
>
> ```bash
> # 1. 把 Cloudflare 控制台里那串 token 存成文件（只含 token 本身）
> # 2. 写入仓库 secret（脚本会先校验 53 位形状，再走 stdin）
> pnpm setup-deploy-token -- ./cf-token.txt
> # 2b. 或者直接从已有的 .env 里读，不必复制粘贴
> pnpm setup-deploy-token -- --env G:/CPA/video/hereimg.com/.env.production
> # 3. 触发部署
> gh workflow run deploy.yml --ref main
> ```
>
> ### ⚠️ 「token 失效」多半是「权限不够」——两者的报错长得很像
>
> Cloudflare 对**权限不足**和**凭据无效**都可能回 `Authentication error
[code: 10000]`，只看一条报错会误判。分辨办法是**多探一个端点**：
>
> | 探测                                       | 含义                                     |
> | ------------------------------------------ | ---------------------------------------- |
> | `GET /accounts`                            | 凭据本身有效                             |
> | `GET /accounts/<id>/tokens/verify`         | 账户级 token 的**状态**（active / 失效） |
> | `GET /accounts/<id>/pages/projects/<name>` | 有没有 **Pages:Edit** 权限               |
>
> **账户级 token（`cfat_`）不能拿去调 `/user/tokens/verify`**——那个端点只认
> 用户级 token（`cfut_`），账户级 token 在那儿**必然**返回
> `{"code":1000,"message":"Invalid API Token"}` / HTTP 401，哪怕它状态是
> `active`。把它当成「token 死了」就会白折腾：官方文档写明
> 「The `/user/tokens/verify` endpoint only verifies user API tokens. Use the
> account endpoint for Account API tokens」。
>
> 本地自查（不打印 token 值，只打印状态与缺哪个权限）：
>
> ```bash
> pnpm check-deploy-credentials -- --env G:/path/to/.env.production
> pnpm check-deploy-credentials -- ./cf-token.txt
> ```
>
> ### 加权限不用换 token
>
> 如果诊断结果是「token 有效但缺 Pages 权限」，**改权限即可，不必新建 token**：
> Cloudflare 的 **Edit**（编辑）token 会**保留原密钥值**，只有 **Roll**（重新
> 生成）才会换值。所以：
>
> 1. Cloudflare 控制台 → **Manage account → Account settings → Account API
>    tokens**（用户级 token 则是 My Profile → API Tokens）
> 2. 找到那把 token → **Edit**
> 3. 加一条权限：**Account → Cloudflare Pages → Edit**，Account Resources 选
>    `e8fff1e331e1c60adb6a2c5d666283af`（或 All accounts）
> 4. （可选）再加 **Zone → DNS → Edit**，zone 选 `doublingtimecalculator.net`
>    —— 只有当工作流需要自己建 CNAME 时才必需
> 5. Save。**secret 里那串值不用动**，部署立刻能用
>
> Deploy 工作流的预检也照这个思路改好了：它分别探 `/accounts`、按 token 类型
> 选对 verify 端点、再探 Pages 项目，三种失败给出三种不同的报错，不会再只剩
> 一句 wrangler 的 `Authentication error [code: 10000]`。

---

## 方式三：导出静态文件到其他平台

本站是纯静态站点（`dist/`），可以部署到任何静态托管：

| 平台             | 配置                                      | 免费额度     |
| ---------------- | ----------------------------------------- | ------------ |
| **Netlify**      | Build: `pnpm build`，Publish: `dist`      | 100GB/月带宽 |
| **Vercel**       | 自动识别 Astro                            | 100GB/月带宽 |
| **GitHub Pages** | 需配 `base`                               | 100GB/月带宽 |
| **自建 VPS**     | `scp -r dist/ user@vps:/var/www/` + nginx | 看你的 VPS   |

> ⚠️ 只有 Cloudflare Pages 是**无限带宽**。其他平台超量后要么限速要么收费。
> 这也是本站默认推荐 Cloudflare 的原因。

---

## 环境变量清单

> ⚠️ **先读 [wrangler.toml 接管警告](#wranglertoml-接管警告)**：如果保留了
> `wrangler.toml`，下表所有变量必须写进它的 `[vars]` 段——此时在 Pages →
> Settings → **Environment variables** 里配置是**无效的**。

| 变量                            | 必填 | 说明                                                                               |
| ------------------------------- | ---- | ---------------------------------------------------------------------------------- |
| `SITE_URL`                      | ✅   | 站点绝对 URL（含 `https://`，无尾斜杠），影响 sitemap/og:image/canonical           |
| `NODE_VERSION`                  | ✅   | 固定 `22`（Astro 7.4 要求 ≥22.23.4）                                               |
| `PUBLIC_ADSENSE_CLIENT`         | 可选 | AdSense Publisher ID（`ca-pub-XXXXXXXXXXXXXXXX`）                                  |
| `PUBLIC_ADSENSE_SLOT_STICKY`    | 可选 | Sticky 粘顶横幅 slot ID                                                            |
| `PUBLIC_ADSENSE_SLOT_SIDEBAR`   | 可选 | Sidebar 桌面端侧边栏 slot ID                                                       |
| `PUBLIC_ADSENSE_SLOT_INCONTENT` | 可选 | InContent 文章内 slot ID                                                           |
| `PUBLIC_GA_ID`                  | 可选 | Google Analytics ID 或 GTM 容器 ID（有 cookie，经同意横幅门控）                    |
| `PUBLIC_CF_BEACON_TOKEN`        | 可选 | Cloudflare Web Analytics beacon token（无 cookie）                                 |
| `PUBLIC_GSC_VERIFICATION`       | 可选 | Google Search Console 验证 meta token                                              |
| `PUBLIC_SPONSOR_URL`            | 可选 | 赞助/捐赠卡链接（空 = 不渲染）                                                     |
| `PUBLIC_SPONSOR_IMAGE_URL`      | 可选 | 赞助卡二维码/横幅图（空 = 只显示文字卡）                                           |
| `PUBLIC_GISCUS_REPO`            | 可选 | Giscus 仓库（`owner/repo`，4 个必填项之一）                                        |
| `PUBLIC_GISCUS_REPO_ID`         | 可选 | Giscus 仓库 ID（4 个必填项之一）                                                   |
| `PUBLIC_GISCUS_CATEGORY`        | 可选 | Giscus Discussion 分类名（4 个必填项之一）                                         |
| `PUBLIC_GISCUS_CATEGORY_ID`     | 可选 | Giscus 分类 ID（4 个必填项之一）                                                   |
| `PUBLIC_GISCUS_MAPPING`         | 可选 | Giscus 页面映射方式，默认 `pathname`（唯一可选项）                                 |
| `INDEXNOW_KEY`                  | 本站 | 与仓库根目录 `.indexnow-key` 保持一致；构建时由 `wrangler.toml [vars]` 写入 `.env` |

完整说明见 [`.env.example`](../.env.example)。所有广告/评论变量**留空时对应组件
不渲染**。

---

## IndexNow（自动推送收录）

本站用 IndexNow 协议在内容更新后主动通知搜索引擎。**零额外配置**：

1. 仓库根目录的 `.indexnow-key` 是唯一的 key 来源（8–128 位字母数字或连字符），
   提交进仓库。`wrangler.toml` 的 `INDEXNOW_KEY` 与它保持一致，让构建期也能拿到
   同一个值（`prebuild` 会把 `[vars]` 写进 `.env`）。
2. `pnpm build` 的 postbuild 会把它输出成 `dist/<key>.txt` 公开在站点上
   （IndexNow 协议本来就要求公开这个 key，不是秘密）。
3. Deploy workflow 在构建时注入 `CF_PAGES_COMMIT_SHA=${{ github.sha }}`，
   生成 `dist/.well-known/doublingtimecalculator-deploy.txt`。这个文件不进
   sitemap，只用于证明**当前 Git commit 已经真正上线**，避免自动任务误读上一次
   部署的 sitemap。
4. `.github/workflows/indexnow.yml` 在 **CI workflow 成功之后**自动：
   读取 `.indexnow-key`（或 `wrangler.toml` 的 `INDEXNOW_KEY`）→ 站点地址从
   `wrangler.toml` 或 `src/config/site.ts` 的 `domain` 推导 → 等生产站
   `/.well-known/doublingtimecalculator-deploy.txt` 匹配当前 commit → 校验
   `/<key>.txt` → 读取生产 sitemap → 只提交已上线的 URL（429 / 5xx 短暂重试）。

   触发源是 CI 而不是 Deploy，原因是「线上是否已更新」由**部署标记文件本身**
   回答，而不是由某个工作流的退出码回答：Deploy 若因凭据等无关原因失败，
   挂在它后面的提交任务会被整段跳过；而标记文件是构建期产物，只有真正部署
   成功才会更新。等不到标记时使用 `--skip-if-not-deployed`：这是「还没上线」
   的正常暂态，脚本退出 0 并给出 warning，不会把流水线标红，也不会向搜索
   引擎提交任何 URL。

手工检查而不发送请求：

```bash
pnpm build
pnpm submit-indexnow -- --dry-run
```

手工补推已经上线的生产站：

```bash
pnpm submit-indexnow -- --site https://doublingtimecalculator.net --wait-for-key
```

> IndexNow 只是变更通知，**不保证抓取或收录**；GSC / sitemap 仍是独立链路。

---

## 部署后验证清单

```bash
# 1. 站点可访问
curl -I https://doublingtimecalculator.net/
# 期望: HTTP/2 200

# 2. sitemap 可访问
curl https://doublingtimecalculator.net/sitemap-index.xml
# 期望: 返回 XML，含你的所有页面 URL

# 3. 分类页可访问
curl -I https://doublingtimecalculator.net/rules/
curl -I https://doublingtimecalculator.net/tools/

# 4. 文章页正常
curl -I https://doublingtimecalculator.net/rules/rule-of-72/
# 期望: 200，不是 404

# 5. 法律页可访问
curl -I https://doublingtimecalculator.net/about/
curl -I https://doublingtimecalculator.net/privacy-policy/

# 6. 计算器与 PDF 可达
curl -I https://doublingtimecalculator.net/embed/
curl -I https://doublingtimecalculator.net/downloads/doubling-time-cheat-sheet.pdf
```

### SEO 验证

1. **Google Rich Results Test**：https://search.google.com/test/rich-results
   - 首页：验证 Organization + WebSite + FAQPage 有效
   - 文章页：验证 Article + BreadcrumbList 有效
2. **Google Search Console**：加域名（"网域"方式 → DNS 验证）→ 提交
   `sitemap-index.xml` → 等 24–48 小时看收录
3. **Cloudflare Crawler Hints**：控制台 → 你的域名 → Caching → Crawler Hints 打开
   （免费，一行配置）

### 性能验证

[PageSpeed Insights](https://pagespeed.web.dev)：Lighthouse Performance ≥ 95，
Core Web Vitals 全绿（LCP < 2.5s，CLS < 0.1）。

---

## 上线后的数据复盘（3–7 天）

数据来源：GSC「效果」报告（CTR、点击）；Cloudflare Web Analytics
（`PUBLIC_CF_BEACON_TOKEN`，无 cookie）或 GA4（浏览深度）。

| 指标          | 及格线 / 目标 | 去哪看                 | 不及格怎么办                                                                       |
| ------------- | ------------- | ---------------------- | ---------------------------------------------------------------------------------- |
| CTR（点击率） | ≥ 2% 算合格   | GSC 效果报告           | 低于 2%：检查 title / description / H1 三个标签，以及标题有没有"关键词 + 读者收益" |
| 每日点击      | 持续上涨      | GSC 效果报告           | 新站从个位数涨起是正常的；复盘看的不是绝对值，是趋势                               |
| 人均浏览页数  | ≥ 1.5 页      | CF Web Analytics / GA4 | < 1.5 页 = 内链不够：每篇文章至少 3 条站内链接                                     |
| 每周新增内页  | 5+ 篇         | 自己数                 | **只加不改旧页**——已收录的页面不要在复盘期大改                                     |

---

## 常见问题

### Q: 构建失败，报 `Cannot find module 'astro:content'`

A: Cloudflare Pages 的 Node 版本不对。确认环境变量 `NODE_VERSION=22` 已配。

### Q: 构建失败，报 `ERR_PNPM_IGNORED_BUILDS`

A: pnpm 版本太新，需要 `pnpm-workspace.yaml` 里的 `allowBuilds` 配置（仓库已自带）：

```bash
cat pnpm-workspace.yaml
# 应该看到:
# allowBuilds:
#   esbuild: true
#   sharp: true
```

### Q: 部署成功但页面 404

A: 检查 Cloudflare 的 **Build output directory** 是不是 `dist`（不是 `public` 或
`.next`）。

### Q: sitemap 里的 URL 还是 `*.pages.dev` 而不是自定义域名

A: `SITE_URL` 没更新或没重新部署。改完必须触发一次新部署。`pnpm check-config`
能本地抓到这个问题。

### Q: 站点能打开，但联系邮箱发不出去

A: 检查域名是否真的注册（`nslookup -type=NS <domain>`）以及 MX 记录是否存在。
域名没注册时，任何 `@该域名` 的邮箱都无法投递——这与站点服务器无关。

### Q: 我想加 Content-Security-Policy（CSP）

A: 默认不带 CSP（`public/_headers` 里已有 COOP/nosniff/XFO/Referrer-Policy 四条
基础头）。如果自建 CSP，注意站内**有内联脚本**（防 FOUC 主题初始化、主题切换、
搜索、AdSense 按需加载），`script-src` 需要 `'unsafe-inline'`（或逐脚本 hash）；
开启广告还要放行 `pagead2.googlesyndication.com` 系域名，开启评论放行
`giscus.app`，开启 GA 放行 `googletagmanager.com`。一个可用起点（在
`public/_headers` 按路径追加，改完重新部署并逐项验证主题切换/搜索/评论/广告）：

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' pagead2.googlesyndication.com static.cloudflareinsights.com www.googletagmanager.com giscus.app; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src giscus.app; connect-src 'self' cloudflareinsights.com region1.google-analytics.com;
```

---

## 下一步

- [内容格式](./content-format.md)：怎么写 MDX 文章
- [开发说明](./development.md)：本地怎么跑
- [SEO 说明](./seo.md)：关键词与结构化数据
- 回到 [README](../README.md)
