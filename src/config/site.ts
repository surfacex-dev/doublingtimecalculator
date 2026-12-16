/**
 * Site configuration — the single source of truth for game-specific metadata.
 *
 * 👉 APPLY TEMPLATE: Change every field here when building a new game wiki.
 * This is part of the CONFIG LAYER — framework code reads from here, never the reverse.
 */

export interface SiteConfig {
  /** Full site name, used in <title> suffix and Organization JSON-LD. e.g. "Doubling Time Calculator" */
  name: string;
  /** Short name for PWA manifest, mobile logo, and the long-title <title> suffix (>50 chars). e.g. "DTC" */
  shortName: string;
  /** Site description for Organization JSON-LD and og:site_name. */
  description: string;
  /** Domain without protocol or trailing slash. e.g. "doublingtimecalculator.net" */
  domain: string;
  /**
   * Released version of the site. Kept in one place so the changelog, the
   * version-consistency gate (tests/versions.test.ts) and any future release
   * automation all read the same value.
   */
  version: string;
  /** Hero tagline shown under the site title. */
  tagline: string;
  /** Copyright / legal disclaimer line shown in footer. */
  legalNotice: string;
  /**
   * Optional public contact email — rendered as a mailto link on the contact
   * page when set. AdSense reviewers look for a reachable contact channel;
   * if you run no social channels, set this.
   *
   * ⚠️ PLACEHOLDER: support@doublingtimecalculator.net is a stand-in. Replace
   * it with a mailbox you actually read BEFORE submitting the site to Google
   * AdSense — a dead contact address is one of the most common reasons a
   * finance site gets rejected in review. Every legal page renders this one
   * value, so changing it here updates all of them at once.
   */
  contactEmail?: string;
  social: {
    /** Official game website URL (the game itself, not the wiki). */
    official: string;
    discord?: string;
    youtube?: string;
    twitter?: string;
    reddit?: string;
  };
  /**
   * Canonical profiles this site belongs to (source repository, official
   * profiles, reference pages…). Emitted as Organization JSON-LD `sameAs` —
   * helps Google / AI engines link this site to its knowledge-graph entity.
   */
  sameAs?: string[];
  /**
   * Public source repository.
   *
   * The calculation module is the whole credibility of a finance calculator:
   * a reader who can open src/lib/doubling.ts and check the formula is worth
   * more than any claim of accuracy. The footer links here, and the README
   * links back to the site, so the two reinforce each other.
   */
  repoUrl?: string;
  game: {
    /** Full game name. */
    name: string;
    /** Platform: "Roblox" | "Steam" | "Epic Games" | "Mobile" | ... */
    platform: string;
    /** Developer / studio name. */
    developer: string;
    /** Genre description. */
    genre: string;
    /** ISO release date (optional). */
    releaseDate?: string;
  };
  /**
   * Dimensions of the default OG/Twitter share image (public/images/hero.webp).
   * Emitted as og:image:width / og:image:height so social crawlers can render
   * the share card without downloading the image first.
   */
  ogImageWidth: number;
  ogImageHeight: number;
  /** Default author name for articles without an explicit `author` in frontmatter (E-E-A-T signal). */
  defaultAuthor?: string;
  /**
   * Build-time site-type signal, written by apply-template for the non-default
   * presets only ('coupon-hub' | 'tutorial-hub'). Game-wiki forks carry NO
   * line at all (absent = game-wiki), keeping the zero-breaking output
   * byte-identical. Read by presentation-layer variants — e.g. the coupon
   * deals overview on the codes list page.
   */
  siteType?: 'coupon-hub' | 'tutorial-hub';
}

export const site: SiteConfig = {
  name: 'Doubling Time Calculator',
  shortName: 'DTC',
  description:
    'Free doubling time calculator with the exact formula, Rule of 72, Rule of 70 and Rule of 69.3 side by side. See the error, compare real returns, and explore doubling scenarios.',
  domain: 'doublingtimecalculator.net',
  tagline: 'See how fast anything doubles — and how far the shortcuts drift.',
  legalNotice:
    'Doubling Time Calculator is an independent educational tool. Results are estimates, not financial advice.',
  contactEmail: 'support@doublingtimecalculator.net',
  social: {
    official: 'https://doublingtimecalculator.net',
  },
  sameAs: ['https://github.com/surfacex-dev/doublingtimecalculator'],
  /**
   * Released version of the site. Kept in one place so the changelog, the
   * version-consistency gate (tests/versions.test.ts) and any future release
   * automation all read the same value.
   */
  version: '0.1.0',
  repoUrl: 'https://github.com/surfacex-dev/doublingtimecalculator',
  // Framework compatibility: BaseLayout reads site.game.name. Repurposed as
  // the subject descriptor — no game-specific meaning remains.
  game: {
    name: 'Doubling Time',
    platform: 'Web tool',
    developer: 'Doubling Time Calculator',
    genre: 'Finance calculator',
  },
  ogImageWidth: 1200,
  ogImageHeight: 630,
  defaultAuthor: 'Doubling Time Calculator',
};

/** Absolute site URL (no trailing slash). Falls back to the Astro `site` config. */
export const siteUrl: string = (process.env.SITE_URL || `https://${site.domain}`).replace(
  /\/$/,
  '',
);

/** Resolved site type — an absent `siteType` line means the default game wiki. */
export const siteType: 'game-wiki' | 'coupon-hub' | 'tutorial-hub' = site.siteType ?? 'game-wiki';
