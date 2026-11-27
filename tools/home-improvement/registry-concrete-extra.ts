import type { ToolDef } from '../types';

const c = 'home-improvement' as const;

export const TOOLS: ToolDef[] = [
  // Phase-2 routes. Stub = noindex, not in sitemap, not linked. Flip to 'full' when built.
  {
    slug: 'concrete-cost-per-yard',
    name: 'Concrete Cost per Yard',
    blurb: 'What ready-mix costs per yard, and what adds to it.',
    anchor: 'Concrete cost per yard calculator',
    cluster: c,
    group: 'Concrete',
    related: ['concrete-slab-calculator', 'concrete-bag-calculator', 'cubic-yard-calculator'],
    status: 'stub',
  },
  {
    slug: 'cubic-yard-calculator',
    name: 'Cubic Yard Calculator',
    blurb: 'Cubic yards for any length, width and depth.',
    anchor: 'Cubic yard calculator for any material',
    cluster: c,
    group: 'Landscape',
    related: ['gravel-calculator', 'mulch-calculator', 'concrete-slab-calculator'],
    status: 'stub',
  },
  {
    slug: 'rebar-calculator',
    name: 'Rebar Calculator',
    blurb: 'Linear feet and sticks of rebar for a slab grid.',
    anchor: 'Rebar calculator for slab grids',
    cluster: c,
    group: 'Concrete',
    related: ['concrete-slab-calculator', 'concrete-footing-calculator', 'concrete-bag-calculator'],
    status: 'stub',
  },
  {
    slug: 'sonotube-calculator',
    name: 'Sonotube Calculator',
    blurb: 'Concrete for round form tubes and piers.',
    anchor: 'Sonotube calculator for round piers',
    cluster: c,
    group: 'Concrete',
    related: ['fence-post-concrete-calculator', 'concrete-footing-calculator', 'concrete-bag-calculator'],
    status: 'stub',
  },
];
