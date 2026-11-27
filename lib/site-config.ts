/**
 * Brand and site constants only. No registry imports, so client components
 * can use it without bundling every tool definition.
 */
export const SITE = {
  name: 'ToolCrate',
  url: 'https://toolcrate.cloud',
  email: 'hello@toolcrate.cloud',
  tagline: 'Free calculators for home projects, money, pay and taxes',
  locale: 'en_US',
  /** Last full content review. Shown on pages and in sitemap lastmod. */
  updated: '2026-11-28',
  /**
   * Shown in the "Reviewed by" line. Replace with a real, named reviewer before
   * applying to AdSense, ideally per cluster (a CPA for tax pages, an attorney for
   * family law). See DECISIONS.md #16. Do not invent a person here.
   */
  reviewer: {
    name: 'ToolCrate Editorial',
    role: 'Formulas checked against the cited primary sources',
  },
  /** Optional analytics, script tag only. Set at build time; empty = off. */
  analytics: {
    cloudflareToken: process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ?? '',
    plausibleDomain: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '',
  },
} as const;
