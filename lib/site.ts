/**
 * Site config and the tool registry. Plain data: no React, no Next imports,
 * so scripts (OG image generator, tests) can import it too.
 */

export const SITE = {
  name: 'SlabMath',
  url: 'https://slabmath.com',
  email: 'hello@slabmath.com',
  tagline: 'Free concrete and hardscape calculators',
  locale: 'en_US',
  /** Last full content review. Shown on pages and in sitemap lastmod. */
  updated: '2026-11-27',
  /**
   * Shown in the "Reviewed by" line. Replace with a real, named reviewer
   * (ideally a working concrete contractor) before applying to AdSense.
   * See DECISIONS.md #14. Do not invent a person here.
   */
  reviewer: {
    name: 'SlabMath Editorial',
    role: 'Calculator math checked against manufacturer bag yields and the IRC',
  },
  /** Optional analytics, script tag only. Set at build time; empty = off. */
  analytics: {
    cloudflareToken: process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ?? '',
    plausibleDomain: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '',
  },
} as const;

/** full = finished copy; thin = working tool + short copy, expand before launch; stub = phase 2 route, noindex. */
export type ToolStatus = 'full' | 'thin' | 'stub';

export interface Tool {
  slug: string;
  name: string;
  /** One line for home tiles and related-tool cards. */
  blurb: string;
  /** Descriptive anchor text for internal links. Never "click here". */
  anchor: string;
  related: string[];
  status: ToolStatus;
  group: 'Concrete' | 'Landscape' | 'Interior';
}

export const TOOLS: Tool[] = [
  {
    slug: 'concrete-slab-calculator',
    name: 'Concrete Slab Calculator',
    blurb: 'Cubic yards, bags, rebar and cost for patios, pads and driveways.',
    anchor: 'Concrete slab calculator for patios, pads and driveways',
    related: ['concrete-bag-calculator', 'concrete-footing-calculator', 'gravel-calculator', 'concrete-steps-calculator'],
    status: 'full',
    group: 'Concrete',
  },
  {
    slug: 'concrete-footing-calculator',
    name: 'Concrete Footing Calculator',
    blurb: 'Concrete for trench and wall footings, with continuous rebar.',
    anchor: 'Concrete footing calculator for trench and wall footings',
    related: ['concrete-slab-calculator', 'concrete-bag-calculator', 'fence-post-concrete-calculator'],
    status: 'thin',
    group: 'Concrete',
  },
  {
    slug: 'concrete-steps-calculator',
    name: 'Concrete Steps Calculator',
    blurb: 'Volume and bags for poured stairs, with an optional top landing.',
    anchor: 'Concrete steps calculator for poured stairs and stoops',
    related: ['concrete-slab-calculator', 'concrete-bag-calculator', 'paver-calculator'],
    status: 'thin',
    group: 'Concrete',
  },
  {
    slug: 'concrete-bag-calculator',
    name: 'Concrete Bag Calculator',
    blurb: 'How many 40, 50, 60 or 80 lb bags for any pour.',
    anchor: 'Concrete bag calculator for 40, 50, 60 and 80 lb bags',
    related: ['concrete-slab-calculator', 'fence-post-concrete-calculator', 'concrete-steps-calculator'],
    status: 'thin',
    group: 'Concrete',
  },
  {
    slug: 'fence-post-concrete-calculator',
    name: 'Fence Post Concrete Calculator',
    blurb: 'Bags of concrete per post hole, for any post count.',
    anchor: 'Fence post concrete calculator for bags per hole',
    related: ['concrete-bag-calculator', 'concrete-footing-calculator', 'gravel-calculator'],
    status: 'thin',
    group: 'Concrete',
  },
  {
    slug: 'gravel-calculator',
    name: 'Gravel Calculator',
    blurb: 'Cubic yards and tons of gravel or crushed stone.',
    anchor: 'Gravel calculator for cubic yards and tons',
    related: ['concrete-slab-calculator', 'paver-calculator', 'mulch-calculator'],
    status: 'thin',
    group: 'Landscape',
  },
  {
    slug: 'paver-calculator',
    name: 'Paver Calculator',
    blurb: 'Pavers, base gravel and bedding sand for a patio or walk.',
    anchor: 'Paver calculator with base gravel and bedding sand',
    related: ['gravel-calculator', 'concrete-slab-calculator', 'sod-calculator'],
    status: 'thin',
    group: 'Landscape',
  },
  {
    slug: 'mulch-calculator',
    name: 'Mulch Calculator',
    blurb: 'Cubic yards or bags of mulch for any bed depth.',
    anchor: 'Mulch calculator for cubic yards and bags',
    related: ['gravel-calculator', 'sod-calculator', 'paver-calculator'],
    status: 'thin',
    group: 'Landscape',
  },
  {
    slug: 'sod-calculator',
    name: 'Sod Calculator',
    blurb: 'Square feet, slabs and pallets of sod for a lawn.',
    anchor: 'Sod calculator for square feet, slabs and pallets',
    related: ['mulch-calculator', 'gravel-calculator', 'paver-calculator'],
    status: 'thin',
    group: 'Landscape',
  },
  {
    slug: 'paint-calculator',
    name: 'Paint Calculator',
    blurb: 'Gallons of paint for a room, minus doors and windows.',
    anchor: 'Paint calculator for gallons per room',
    related: ['drywall-calculator', 'tile-calculator', 'concrete-slab-calculator'],
    status: 'thin',
    group: 'Interior',
  },
  {
    slug: 'tile-calculator',
    name: 'Tile Calculator',
    blurb: 'Tiles and boxes for a floor or wall, with cut waste.',
    anchor: 'Tile calculator for tiles and boxes',
    related: ['paint-calculator', 'drywall-calculator', 'paver-calculator'],
    status: 'thin',
    group: 'Interior',
  },
  {
    slug: 'drywall-calculator',
    name: 'Drywall Calculator',
    blurb: 'Sheets of drywall for walls and ceilings.',
    anchor: 'Drywall calculator for 4x8 and 4x12 sheets',
    related: ['paint-calculator', 'tile-calculator', 'concrete-slab-calculator'],
    status: 'thin',
    group: 'Interior',
  },
  // Phase 2: routes exist, noindex, not in sitemap, not linked.
  {
    slug: 'concrete-cost-per-yard',
    name: 'Concrete Cost per Yard',
    blurb: 'What ready-mix costs per yard, and what adds to it.',
    anchor: 'Concrete cost per yard',
    related: ['concrete-slab-calculator'],
    status: 'stub',
    group: 'Concrete',
  },
  {
    slug: 'cubic-yard-calculator',
    name: 'Cubic Yard Calculator',
    blurb: 'Cubic yards for any length, width and depth.',
    anchor: 'Cubic yard calculator',
    related: ['concrete-slab-calculator'],
    status: 'stub',
    group: 'Landscape',
  },
  {
    slug: 'rebar-calculator',
    name: 'Rebar Calculator',
    blurb: 'Linear feet and sticks of rebar for a slab grid.',
    anchor: 'Rebar calculator',
    related: ['concrete-slab-calculator'],
    status: 'stub',
    group: 'Concrete',
  },
  {
    slug: 'sonotube-calculator',
    name: 'Sonotube Calculator',
    blurb: 'Concrete for round form tubes and piers.',
    anchor: 'Sonotube calculator',
    related: ['concrete-slab-calculator'],
    status: 'stub',
    group: 'Concrete',
  },
];

export const PHASE1_TOOLS = TOOLS.filter((t) => t.status !== 'stub');

export function getTool(slug: string): Tool {
  const t = TOOLS.find((x) => x.slug === slug);
  if (!t) throw new Error(`Unknown tool: ${slug}`);
  return t;
}

export function relatedTools(slug: string): Tool[] {
  return getTool(slug)
    .related.map(getTool)
    .filter((t) => t.status !== 'stub');
}

export interface StaticPage {
  path: string;
  title: string;
  /** Show in footer nav */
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
