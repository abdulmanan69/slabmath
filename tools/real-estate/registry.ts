import type { ToolDef } from '../types';

// Cluster: real-estate. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
const c = 'real-estate' as const;

export const TOOLS: ToolDef[] = [
  {
    slug: 'rental-property-calculator',
    name: 'Rental Property Calculator',
    blurb: 'Full pro forma: cash flow, cap rate, cash-on-cash, DSCR, GRM and a 30-year equity table.',
    anchor: 'Rental property calculator with a full cash flow pro forma',
    cluster: c,
    related: ['cap-rate-calculator', 'cash-on-cash-return-calculator', 'brrrr-calculator', 'house-hacking-calculator'],
    status: 'full',
  },
  {
    slug: 'cap-rate-calculator',
    name: 'Cap Rate Calculator',
    blurb: 'NOI and cap rate from rent and expenses, plus the price that hits your target cap rate.',
    anchor: 'Cap rate calculator with NOI and target-price math',
    cluster: c,
    related: ['rental-property-calculator', 'cash-on-cash-return-calculator', 'brrrr-calculator'],
    status: 'full',
  },
  {
    slug: 'cash-on-cash-return-calculator',
    name: 'Cash-on-Cash Return Calculator',
    blurb: 'Annual pre-tax cash flow over the cash you put in, with the mortgage built in.',
    anchor: 'Cash-on-cash return calculator for rental property',
    cluster: c,
    related: ['rental-property-calculator', 'cap-rate-calculator', 'brrrr-calculator'],
    status: 'full',
  },
  {
    slug: 'brrrr-calculator',
    name: 'BRRRR Calculator',
    blurb: 'Cash left in the deal, cash-out at refinance, new payment and post-refi cash flow.',
    anchor: 'BRRRR calculator for buy, rehab, rent, refinance deals',
    cluster: c,
    related: ['cash-on-cash-return-calculator', 'rental-property-calculator', 'cap-rate-calculator'],
    status: 'full',
  },
  {
    slug: 'house-hacking-calculator',
    name: 'House Hacking Calculator',
    blurb: 'Live in one unit of a 2-4 unit building: your real housing cost and move-out cash flow.',
    anchor: 'House hacking calculator for duplexes, triplexes and fourplexes',
    cluster: c,
    related: ['rental-property-calculator', 'cash-on-cash-return-calculator', 'brrrr-calculator'],
    status: 'full',
  },
];
