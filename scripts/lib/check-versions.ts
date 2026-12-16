/**
 * [WHY]:    版本号曾经散落在 package.json / site.ts / CHANGELOG / roadmap /
 *           AGENTS 四处,只有其中两处被 changelog.test 覆盖,其余两处靠纯纪律——文档漂移
 *           审计多轮在这些面上反复抓漏。本模块把「逐项比对」抽成纯函数,
 *           tests/versions.test.ts 直测后随 pnpm test 进 CI——纪律变门禁(changelog.test 先例),
 *           CLI 壳 scripts/check-versions.ts 供每日体检一键输出红绿。
 * [INPUT]:  各同步面的文件内容字符串(package.json / site.ts / CHANGELOG / roadmap / AGENTS /
 *           README),由调用方读取后注入——保持纯函数可测。
 * [OUTPUT]: checkVersionConsistency() 返回逐项检查结果数组,被 CLI 与测试双方消费。
 * [BOUND]:  只比对字面一致性与存在性,不解析语义;AGENTS Status 的 as-of 日期只做
 *           报告级老化提示(>35 天),不当失败;CI workflow(ci.yml)零改动——
 *           门禁经 pnpm test 自动生效。
 * [PROTOCOL]: 新增版本同步面时,在此加检查项+补 fixture 测试+更新 AGENTS 命令表。
 */

export interface VersionCheck {
  /** 稳定检查项 ID,测试与 CLI 输出引用 */
  id: string;
  ok: boolean;
  /** 通过时为通过描述;失败时为期望 vs 实际 */
  detail: string;
  /** 报告级提示(不判失败),如 as-of 老化 */
  note?: string;
}

/** 四个 dtc-* 技能名——技能增删时同步 .agent/skills/ 与本清单 */
export const SKILLS = [
  'dtc-new-article',
  'dtc-batch-articles',
  'dtc-refresh',
  'dtc-adsense-audit',
] as const;

/** 技能枚举必须各自出现一次的同步面文件 */
export const SKILL_ENUM_SURFACES = ['README.md', 'AGENTS.md'] as const;

const extractPackageVersion = (packageJson: string): string =>
  JSON.parse(packageJson).version;

/** src/config/site.ts 里的 `version: 'x.y.z'` —— 站点版本的唯一声明处 */
const extractSiteVersion = (siteConfig: string): string | null =>
  siteConfig.match(/\bversion:\s*'([^']+)'/)?.[1] ?? null;

/** CHANGELOG 中最新已发布版本段号(跳过 [Unreleased]) */
const extractLatestChangelogVersion = (changelog: string): string | null =>
  changelog.match(/^## \[(\d+\.\d+\.\d+)\]/m)?.[1] ?? null;

const extractRoadmapVersion = (roadmap: string): string | null =>
  roadmap.match(/Current version:\s*v(\d+\.\d+\.\d+)/)?.[1] ?? null;

const extractAgentsStatusVersion = (agents: string): string | null =>
  agents.match(/Status \(as of \d{4}-\d{2}-\d{2}\)\*\*:\s*v(\d+\.\d+\.\d+)/)?.[1] ?? null;

const extractAgentsStatusDate = (agents: string): string | null =>
  agents.match(/Status \(as of (\d{4}-\d{2}-\d{2})\)/)?.[1] ?? null;

export interface VersionCheckInputs {
  packageJson: string;
  siteConfig: string;
  changelog: string;
  roadmap: string;
  agents: string;
  /** 技能枚举同步面的内容,键为文件路径 */
  skillSurfaces: Record<string, string>;
  /** 仅用于 as-of 老化提示的「今天」,ISO 日期;测试可注入固定值 */
  todayIso: string;
}

export function checkVersionConsistency(input: VersionCheckInputs): VersionCheck[] {
  const checks: VersionCheck[] = [];
  const pkgVersion = extractPackageVersion(input.packageJson);
  const siteVersion = extractSiteVersion(input.siteConfig);
  const changelogVersion = extractLatestChangelogVersion(input.changelog);
  const roadmapVersion = extractRoadmapVersion(input.roadmap);
  const agentsVersion = extractAgentsStatusVersion(input.agents);

  checks.push({
    id: 'site-version',
    ok: siteVersion === pkgVersion,
    detail: `package.json ${pkgVersion} ↔ site.ts version ${siteVersion ?? '(not found)'}`,
  });
  checks.push({
    id: 'changelog-latest',
    ok: changelogVersion === pkgVersion,
    detail: `package.json ${pkgVersion} ↔ CHANGELOG latest section ${changelogVersion ?? '(not found)'}`,
  });
  checks.push({
    id: 'roadmap-header',
    ok: roadmapVersion === pkgVersion,
    detail: `package.json ${pkgVersion} ↔ roadmap Current version ${roadmapVersion ?? '(not found)'}`,
  });
  checks.push({
    id: 'agents-status',
    ok: agentsVersion === pkgVersion,
    detail: `package.json ${pkgVersion} ↔ AGENTS Status ${agentsVersion ?? '(not found)'}`,
  });

  // AGENTS Status as-of 日期老化:报告级,不拦(发版日才必更,纯内容周可能数周不动)
  const statusDate = extractAgentsStatusDate(input.agents);
  let asOfNote: string | undefined;
  if (statusDate) {
    const days = Math.round(
      (Date.parse(`${input.todayIso}T00:00:00`) - Date.parse(`${statusDate}T00:00:00`)) / 86_400_000,
    );
    if (days > 35) asOfNote = `AGENTS Status as-of ${statusDate} is ${days} days old — refresh on next release`;
  }

  // 技能枚举:每个技能名在每个同步面各至少出现一次
  for (const surface of SKILL_ENUM_SURFACES) {
    const content = input.skillSurfaces[surface] ?? '';
    const missing = SKILLS.filter((skill) => !content.includes(skill));
    checks.push({
      id: `skills-${surface}`,
      ok: missing.length === 0,
      detail:
        missing.length === 0
          ? `${surface}: all ${SKILLS.length} dtc-* skills present`
          : `${surface}: missing ${missing.join(', ')}`,
    });
  }

  if (asOfNote) {
    const status = checks.find((c) => c.id === 'agents-status');
    if (status) status.note = asOfNote;
  }
  return checks;
}
