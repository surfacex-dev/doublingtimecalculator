/**
 * Legal page registry — single source of truth for every legal/policy page.
 *
 * Both the root routes (`/privacy-policy/`) and the locale-prefixed catch-all
 * (`src/pages/[locale]/[legal].astro`) read from here, so a new legal page
 * only has to be declared once and both routing layers pick it up.
 *
 * Adding a page means: add it to LEGAL_PAGES here, add the `<LegalContent>`
 * branch in src/components/layout/LegalContent.astro, and create the root
 * page file. check-links will fail loudly if a footer link points at a page
 * that was never built.
 */

export interface LegalPageDef {
  /** URL slug without slashes, e.g. "privacy-policy". */
  slug: string;
  /** Page <title> / <h1>. */
  title: string;
  /** Meta description — kept under 165 chars for the SEO gate. */
  description: string;
  /** ISO date shown as "Last updated". */
  lastUpdated: string;
  /** Footer label key in src/locales/en.json → footer.*. */
  footerKey: string;
}

export const LEGAL_PAGES: LegalPageDef[] = [
  {
    slug: 'about',
    title: 'About',
    description:
      'What Doubling Time Calculator covers, how every number is computed and tested, and the editorial standards behind our formulas, tables and guides.',
    lastUpdated: '2026-12-16',
    footerKey: 'about',
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    description:
      'How Doubling Time Calculator handles data: no accounts, calculator inputs stay in your browser, and what Google AdSense, Google Analytics and Cloudflare collect.',
    lastUpdated: '2026-12-16',
    footerKey: 'privacyPolicy',
  },
  {
    slug: 'cookie-policy',
    title: 'Cookie Policy',
    description:
      'Every cookie and local storage key used on Doubling Time Calculator, what each one does, and how to switch them off in your browser or Google Ads.',
    lastUpdated: '2026-12-16',
    footerKey: 'cookiePolicy',
  },
  {
    slug: 'terms-of-service',
    title: 'Terms of Service',
    description:
      'The terms that apply to using Doubling Time Calculator: educational purpose only, no financial advice, our intellectual property, liability limits and governing law.',
    lastUpdated: '2026-12-16',
    footerKey: 'termsOfService',
  },
  {
    slug: 'disclaimer',
    title: 'Disclaimer',
    description:
      'Doubling Time Calculator provides educational estimates, not financial, investment, tax or legal advice. Read the assumptions behind every result before relying on it.',
    lastUpdated: '2026-12-16',
    footerKey: 'disclaimer',
  },
  {
    slug: 'advertising-disclosure',
    title: 'Advertising Disclosure',
    description:
      'How advertising works on Doubling Time Calculator, why ads never influence our formulas or verdicts, and how to report a misleading advertisement.',
    lastUpdated: '2026-12-16',
    footerKey: 'advertisingDisclosure',
  },
  {
    slug: 'copyright',
    title: 'Copyright',
    description:
      'Copyright notice for Doubling Time Calculator content, third-party trademarks, reuse rules, and how to file a DMCA takedown request.',
    lastUpdated: '2026-12-16',
    footerKey: 'copyright',
  },
  {
    slug: 'contact',
    title: 'Contact',
    description:
      'Reach Doubling Time Calculator: report a calculation error, request a correction, file a copyright claim or ask about advertising and partnerships.',
    lastUpdated: '2026-12-16',
    footerKey: 'contact',
  },
];

export const LEGAL_SLUGS = LEGAL_PAGES.map((p) => p.slug);

/** Look up a page definition by slug. */
export function getLegalPage(slug: string): LegalPageDef | undefined {
  return LEGAL_PAGES.find((p) => p.slug === slug);
}
