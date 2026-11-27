import type { ToolDef } from '../types';

// Cluster: legal. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
export const TOOLS: ToolDef[] = [
  {
    slug: 'severance-pay-calculator',
    name: 'Severance Pay Calculator',
    blurb: 'Severance from your policy formula, PTO payout, benefits value and 2026 withholding on the check.',
    anchor: 'severance pay calculator',
    cluster: 'legal',
    related: ['paycheck-tax-calculator', 'hourly-to-salary-calculator', 'child-support-calculator', 'alimony-calculator'],
    status: 'full',
  },
  {
    slug: 'child-support-calculator',
    name: 'Child Support Calculator',
    blurb: 'Guideline child support for Texas, New York, Nevada, Mississippi and Wisconsin. Official links for every other state.',
    anchor: 'child support calculator by state',
    cluster: 'legal',
    related: ['alimony-calculator', 'severance-pay-calculator', 'paycheck-tax-calculator'],
    status: 'full',
  },
  {
    slug: 'alimony-calculator',
    name: 'Alimony Calculator',
    blurb: 'Statutory alimony formulas and caps for Illinois, Colorado, Texas, Massachusetts and Florida, with the statute for every state.',
    anchor: 'alimony calculator by state',
    cluster: 'legal',
    related: ['child-support-calculator', 'severance-pay-calculator', 'debt-snowball-calculator'],
    status: 'full',
  },
];
