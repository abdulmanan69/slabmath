import type { ToolDef } from '../types';

const c = 'home-improvement' as const;

// Roofing, decks, fence cost and sod cost. Owned by the roofing/deck work stream.
export const TOOLS: ToolDef[] = [
  {
    slug: 'roofing-calculator',
    name: 'Roofing Calculator',
    blurb: 'Roof area, squares, shingle bundles, underlayment and drip edge from your footprint and pitch.',
    anchor: 'Roofing calculator for squares and shingle bundles',
    cluster: c,
    group: 'Roofing & Decks',
    related: ['deck-calculator', 'fence-cost-calculator', 'drywall-calculator', 'paint-calculator'],
    status: 'full',
  },
  {
    slug: 'deck-calculator',
    name: 'Deck Calculator',
    blurb: 'Deck boards, joists, beams, posts and screws for any deck size, with a decking cost range.',
    anchor: 'Deck calculator for boards, joists and posts',
    cluster: c,
    group: 'Roofing & Decks',
    related: ['roofing-calculator', 'fence-post-concrete-calculator', 'concrete-bag-calculator', 'fence-cost-calculator'],
    status: 'full',
  },
  {
    slug: 'fence-cost-calculator',
    name: 'Fence Cost Calculator',
    blurb: 'Posts, rails, pickets or panels, post concrete and a low-to-high fence cost.',
    anchor: 'Fence cost calculator for posts, pickets and concrete',
    cluster: c,
    group: 'Landscape',
    related: ['fence-post-concrete-calculator', 'deck-calculator', 'concrete-bag-calculator', 'sod-cost-calculator'],
    status: 'full',
  },
  {
    slug: 'sod-cost-calculator',
    name: 'Sod Cost Calculator',
    blurb: 'What a new sod lawn costs: sod, pallets, delivery, labor and prep per square foot.',
    anchor: 'Sod cost calculator with delivery and installation',
    cluster: c,
    group: 'Landscape',
    related: ['sod-calculator', 'mulch-calculator', 'paver-calculator', 'fence-cost-calculator'],
    status: 'full',
  },
];
