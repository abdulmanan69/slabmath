/**
 * Site config plus registry helpers. Plain data: no React, no Next imports,
 * so scripts (OG images, route generation) and tests can import it.
 */
import { ALL_TOOLS, toolsInCluster } from '../tools/registry';
import { CLUSTERS, getCluster, type Cluster, type ClusterSlug } from '../clusters/registry';
import type { ToolDef } from '../tools/types';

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

export type Tool = ToolDef;
export type { Cluster, ClusterSlug };
export { CLUSTERS, getCluster, toolsInCluster };

/** Every tool including stubs. */
export const TOOLS = ALL_TOOLS;
/** Indexable tools: built and in the sitemap. */
export const LIVE_TOOLS = ALL_TOOLS.filter((t) => t.status !== 'stub');

export function getTool(slug: string): Tool {
  const t = ALL_TOOLS.find((x) => x.slug === slug);
  if (!t) throw new Error(`Unknown tool: ${slug}`);
  return t;
}

export function relatedTools(slug: string): Tool[] {
  return getTool(slug)
    .related.map((s) => ALL_TOOLS.find((t) => t.slug === s))
    .filter((t): t is Tool => !!t && t.status !== 'stub');
}

/** Clusters that have at least one live tool, in nav order. */
export function liveClusters(): Cluster[] {
  return CLUSTERS.filter((c) => toolsInCluster(c.slug).length > 0);
}

export interface StaticPage {
  path: string;
  title: string;
  footer: boolean;
}

export const STATIC_PAGES: StaticPage[] = [
  { path: '/about', title: 'About', footer: true },
  { path: '/contact', title: 'Contact', footer: true },
  { path: '/privacy', title: 'Privacy Policy', footer: true },
  { path: '/terms', title: 'Terms of Use', footer: true },
  { path: '/disclaimer', title: 'Disclaimer', footer: true },
  { path: '/sitemap', title: 'Site Map', footer: true },
];

export function absoluteUrl(path: string): string {
  if (path === '/' || path === '') return SITE.url;
  return `${SITE.url}${path.startsWith('/') ? path : `/${path}`}`;
}
