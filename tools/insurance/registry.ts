import type { ToolDef } from '../types';

// Cluster: insurance. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
const c = 'insurance' as const;

export const TOOLS: ToolDef[] = [
  {
    slug: 'hsa-vs-fsa-calculator',
    name: 'HSA vs FSA Calculator',
    blurb: 'Tax savings and forfeiture risk for an HSA and an FSA, side by side, with 2026 limits.',
    anchor: 'HSA vs FSA calculator with 2026 limits',
    cluster: c,
    group: 'Health',
    related: ['hdhp-calculator', 'hsa-contribution-calculator', 'term-life-insurance-calculator'],
    status: 'full',
  },
  {
    slug: 'hdhp-calculator',
    name: 'HDHP vs PPO Calculator',
    blurb: 'Total yearly cost of a high-deductible plan and a PPO, and the spending level where they cross.',
    anchor: 'HDHP vs PPO break-even calculator',
    cluster: c,
    group: 'Health',
    related: ['hsa-vs-fsa-calculator', 'hsa-contribution-calculator', 'umbrella-insurance-calculator'],
    status: 'full',
  },
  {
    slug: 'hsa-contribution-calculator',
    name: 'HSA Contribution Calculator',
    blurb: 'Your 2026 HSA limit by coverage, age and months eligible, and the room left to contribute.',
    anchor: 'HSA contribution limit calculator for 2026',
    cluster: c,
    group: 'Health',
    related: ['hsa-vs-fsa-calculator', 'hdhp-calculator', 'term-life-insurance-calculator'],
    status: 'full',
  },
  {
    slug: 'term-life-insurance-calculator',
    name: 'Term Life Insurance Calculator',
    blurb: 'How much term life to buy, by the DIME method and by income replacement, minus what you have.',
    anchor: 'Term life insurance calculator using the DIME method',
    cluster: c,
    group: 'Life & liability',
    related: ['umbrella-insurance-calculator', 'hsa-contribution-calculator', 'hsa-vs-fsa-calculator'],
    status: 'full',
  },
  {
    slug: 'umbrella-insurance-calculator',
    name: 'Umbrella Insurance Calculator',
    blurb: 'Umbrella coverage sized to your net worth, future pay and household risks, in $1M steps.',
    anchor: 'Umbrella insurance calculator for how much coverage to buy',
    cluster: c,
    group: 'Life & liability',
    related: ['term-life-insurance-calculator', 'hdhp-calculator', 'hsa-vs-fsa-calculator'],
    status: 'full',
  },
];
