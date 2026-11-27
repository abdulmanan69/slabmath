import type { ToolDef } from '../types';

// Cluster: trucking. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
export const TOOLS: ToolDef[] = [
  {
    slug: 'trucking-cost-per-mile-calculator',
    name: 'Trucking Cost Per Mile Calculator',
    blurb: 'Fixed and running costs per mile, break-even per loaded mile and the rate to quote at your margin.',
    anchor: 'trucking cost per mile and break-even rate calculator',
    cluster: 'trucking',
    related: ['freight-rate-calculator', 'fuel-surcharge-calculator', 'invoice-generator', '1099-vs-w2-calculator'],
    status: 'full',
  },
  {
    slug: 'fuel-surcharge-calculator',
    name: 'Fuel Surcharge Calculator',
    blurb: 'Fuel surcharge per mile and per load from diesel, base price and MPG, or as a percent of linehaul.',
    anchor: 'fuel surcharge calculator per mile and per load',
    cluster: 'trucking',
    related: ['freight-rate-calculator', 'trucking-cost-per-mile-calculator', 'invoice-generator'],
    status: 'full',
  },
  {
    slug: 'freight-rate-calculator',
    name: 'Freight Rate Calculator',
    blurb: 'Revenue per loaded and all-in mile, with deadhead, fuel and accessorials, and profit at your cost per mile.',
    anchor: 'freight rate calculator with deadhead and accessorials',
    cluster: 'trucking',
    related: ['trucking-cost-per-mile-calculator', 'fuel-surcharge-calculator', 'invoice-generator', 'late-fee-calculator'],
    status: 'full',
  },
];
