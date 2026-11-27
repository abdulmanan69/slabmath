import type { ToolDef } from '../types';

const c = 'home-improvement' as const;

export const TOOLS: ToolDef[] = [
  // Configs live in ./configs/<slug>.ts, math in lib/math/concrete-extra.ts.
  {
    slug: 'concrete-cost-per-yard',
    name: 'Concrete Cost per Yard',
    blurb: 'Delivered ready-mix cost with short-load, delivery and pump fees.',
    anchor: 'Concrete cost per yard calculator with short-load fees',
    cluster: c,
    group: 'Concrete',
    related: ['concrete-slab-calculator', 'concrete-bag-calculator', 'cubic-yard-calculator', 'concrete-footing-calculator'],
    status: 'full',
  },
  {
    slug: 'cubic-yard-calculator',
    name: 'Cubic Yard Calculator',
    blurb: 'Cubic yards and tons of any material, square or round.',
    anchor: 'Cubic yard calculator for soil, gravel and mulch',
    cluster: c,
    group: 'Landscape',
    related: ['gravel-calculator', 'mulch-calculator', 'concrete-slab-calculator', 'concrete-cost-per-yard'],
    status: 'full',
  },
  {
    slug: 'rebar-calculator',
    name: 'Rebar Calculator',
    blurb: 'Sticks, lap splices and weight of rebar for a slab grid.',
    anchor: 'Rebar calculator for slab grids and lap splices',
    cluster: c,
    group: 'Concrete',
    related: ['concrete-slab-calculator', 'concrete-footing-calculator', 'concrete-cost-per-yard', 'sonotube-calculator'],
    status: 'full',
  },
  {
    slug: 'sonotube-calculator',
    name: 'Sonotube Calculator',
    blurb: 'Concrete and bag counts for round form tubes and piers.',
    anchor: 'Sonotube calculator for round pier forms',
    cluster: c,
    group: 'Concrete',
    related: ['fence-post-concrete-calculator', 'concrete-footing-calculator', 'concrete-bag-calculator', 'rebar-calculator'],
    status: 'full',
  },
];
