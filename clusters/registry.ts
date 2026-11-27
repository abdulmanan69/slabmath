/**
 * Cluster (hub) registry. Order here is nav order. home-improvement stays first.
 * Plain data so scripts and tests can import it.
 */

export type ClusterSlug =
  | 'home-improvement'
  | 'solar'
  | 'legal'
  | 'debt'
  | 'taxes-and-pay'
  | 'real-estate'
  | 'insurance'
  | 'trucking'
  | 'invoicing';

export interface Cluster {
  slug: ClusterSlug;
  /** Nav and hub H1 label. */
  name: string;
  /** One line for home tiles. */
  blurb: string;
  /** Sub-groups shown as sections on the hub, in order. Tools without a group go last. */
  groups: string[];
}

export const CLUSTERS: Cluster[] = [
  {
    slug: 'home-improvement',
    name: 'Home & Hardscape',
    blurb: 'Concrete, gravel, pavers, roofing, decks, paint and more. Quantities you can order.',
    groups: ['Concrete', 'Landscape', 'Roofing & Decks', 'Interior'],
  },
  {
    slug: 'solar',
    name: 'Solar',
    blurb: 'System size, savings and payback for home solar, by state.',
    groups: [],
  },
  {
    slug: 'legal',
    name: 'Severance & Family Law',
    blurb: 'Severance pay, child support and alimony estimates, with the rules cited.',
    groups: [],
  },
  {
    slug: 'debt',
    name: 'Debt Payoff',
    blurb: 'Snowball vs avalanche, credit card payoff and student loan payments.',
    groups: [],
  },
  {
    slug: 'taxes-and-pay',
    name: 'Pay & Taxes',
    blurb: 'Paycheck taxes, 1099 vs W-2, hourly to salary, overtime and crypto tax.',
    groups: ['Pay', 'Crypto tax'],
  },
  {
    slug: 'real-estate',
    name: 'Rental Property',
    blurb: 'Cap rate, cash-on-cash return, BRRRR and house-hacking numbers.',
    groups: [],
  },
  {
    slug: 'insurance',
    name: 'Insurance',
    blurb: 'HSA vs FSA, high-deductible plan break-even, life and umbrella coverage.',
    groups: ['Health', 'Life & liability'],
  },
  {
    slug: 'trucking',
    name: 'Trucking',
    blurb: 'Cost per mile, fuel surcharge and freight rate math for owner-operators.',
    groups: [],
  },
  {
    slug: 'invoicing',
    name: 'Invoicing',
    blurb: 'Free invoice generator, late fees and net-30 due dates.',
    groups: [],
  },
];

export function getCluster(slug: string): Cluster {
  const c = CLUSTERS.find((x) => x.slug === slug);
  if (!c) throw new Error(`Unknown cluster: ${slug}`);
  return c;
}
