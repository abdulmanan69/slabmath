import type { ToolDef } from '../types';

// Cluster: debt. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
export const TOOLS: ToolDef[] = [
  {
    slug: 'debt-snowball-calculator',
    name: 'Debt Snowball Calculator',
    blurb: 'Smallest balance first, minimums roll over. Payoff date, interest and order, compared with avalanche.',
    anchor: 'debt snowball payoff calculator',
    cluster: 'debt',
    related: ['debt-avalanche-calculator', 'credit-card-payoff-calculator', 'student-loan-repayment-calculator'],
    status: 'full',
  },
  {
    slug: 'debt-avalanche-calculator',
    name: 'Debt Avalanche Calculator',
    blurb: 'Highest APR first for the least interest. Payoff date, total interest and order, compared with snowball.',
    anchor: 'debt avalanche payoff calculator',
    cluster: 'debt',
    related: ['debt-snowball-calculator', 'credit-card-payoff-calculator', 'student-loan-repayment-calculator'],
    status: 'full',
  },
  {
    slug: 'credit-card-payoff-calculator',
    name: 'Credit Card Payoff Calculator',
    blurb: 'How long a fixed payment takes, or what you need to pay to hit a deadline, and the interest either way.',
    anchor: 'credit card payoff calculator',
    cluster: 'debt',
    related: ['debt-avalanche-calculator', 'debt-snowball-calculator', 'student-loan-repayment-calculator'],
    status: 'full',
  },
  {
    slug: 'student-loan-repayment-calculator',
    name: 'Student Loan Repayment Calculator',
    blurb: 'Federal loan payments under the 2026 plans: 10-year Standard, RAP, IBR and Tiered Standard.',
    anchor: 'federal student loan repayment calculator',
    cluster: 'debt',
    related: ['debt-avalanche-calculator', 'debt-snowball-calculator', 'credit-card-payoff-calculator'],
    status: 'full',
  },
];
