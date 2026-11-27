import type { ToolDef } from '../types';

// Cluster: taxes-and-pay. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
const c = 'taxes-and-pay' as const;

export const TOOLS: ToolDef[] = [
  {
    slug: 'paycheck-tax-calculator',
    name: 'Paycheck Tax Calculator',
    blurb: 'Take-home pay after 2026 federal, Social Security, Medicare and state tax.',
    anchor: 'Paycheck tax calculator for 2026 take-home pay',
    cluster: c,
    group: 'Pay',
    related: ['hourly-to-salary-calculator', 'overtime-calculator', '1099-vs-w2-calculator'],
    status: 'full',
  },
  {
    slug: '1099-vs-w2-calculator',
    name: '1099 vs W-2 Calculator',
    blurb: 'The contractor rate that matches a W-2 salary, benefits and paid time off.',
    anchor: '1099 vs W-2 calculator for the contractor rate that matches a salary',
    cluster: c,
    group: 'Pay',
    related: ['paycheck-tax-calculator', 'hourly-to-salary-calculator', 'overtime-calculator'],
    status: 'full',
  },
  {
    slug: 'hourly-to-salary-calculator',
    name: 'Hourly to Salary Calculator',
    blurb: 'Hourly pay to annual, monthly, biweekly and weekly, and back again.',
    anchor: 'Hourly to salary calculator with paid time off and overtime',
    cluster: c,
    group: 'Pay',
    related: ['paycheck-tax-calculator', 'overtime-calculator', '1099-vs-w2-calculator'],
    status: 'full',
  },
  {
    slug: 'overtime-calculator',
    name: 'Overtime Calculator',
    blurb: 'Weekly pay with federal overtime and California, Alaska, Colorado or Nevada daily rules.',
    anchor: 'Overtime calculator with federal and state daily overtime rules',
    cluster: c,
    group: 'Pay',
    related: ['hourly-to-salary-calculator', 'paycheck-tax-calculator', '1099-vs-w2-calculator'],
    status: 'full',
  },
  {
    slug: 'crypto-tax-calculator',
    name: 'Crypto Tax Calculator',
    blurb: 'Gain on a crypto sale by FIFO, HIFO or specific ID, and the 2026 federal tax.',
    anchor: 'Crypto tax calculator for capital gains by lot',
    cluster: c,
    group: 'Crypto tax',
    related: ['crypto-staking-tax-calculator', 'paycheck-tax-calculator', '1099-vs-w2-calculator'],
    status: 'full',
  },
  {
    slug: 'crypto-staking-tax-calculator',
    name: 'Crypto Staking Tax Calculator',
    blurb: 'Tax on staking rewards as income, plus the gain when you sell them.',
    anchor: 'Crypto staking tax calculator for rewards income and later sales',
    cluster: c,
    group: 'Crypto tax',
    related: ['crypto-tax-calculator', 'paycheck-tax-calculator', '1099-vs-w2-calculator'],
    status: 'full',
  },
];
