import type { ToolDef } from '../types';

// Cluster: invoicing. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
export const TOOLS: ToolDef[] = [
  {
    slug: 'invoice-generator',
    name: 'Invoice Generator',
    blurb: 'Build a clean invoice with line items, tax, discount and a late-fee clause, then print it or save a PDF.',
    anchor: 'free invoice generator with PDF',
    cluster: 'invoicing',
    related: ['late-fee-calculator', 'net-30-calculator', '1099-vs-w2-calculator', 'hourly-to-salary-calculator'],
    status: 'full',
    calc: { custom: 'InvoiceGenerator' },
  },
  {
    slug: 'late-fee-calculator',
    name: 'Late Fee Calculator',
    blurb: 'Late fee and total due on an overdue invoice: monthly %, daily-prorated annual rate, flat or both.',
    anchor: 'late fee calculator for overdue invoices',
    cluster: 'invoicing',
    related: ['invoice-generator', 'net-30-calculator', 'trucking-cost-per-mile-calculator'],
    status: 'full',
  },
  {
    slug: 'net-30-calculator',
    name: 'Net 30 Calculator',
    blurb: 'Due date and weekday for Net 7 to Net 90 terms, plus what 2/10 net 30 really costs.',
    anchor: 'net 30 due date calculator',
    cluster: 'invoicing',
    related: ['invoice-generator', 'late-fee-calculator', 'trucking-cost-per-mile-calculator'],
    status: 'full',
  },
];
