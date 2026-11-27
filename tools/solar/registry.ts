import type { ToolDef } from '../types';

// Cluster: solar. Add one entry per tool. Slugs must be unique site-wide (see tools/registry.test.ts).
const c = 'solar' as const;

export const TOOLS: ToolDef[] = [
  {
    slug: 'solar-panel-calculator',
    name: 'Solar Panel Calculator',
    blurb: 'System size in kW, panel count and roof area from your yearly use and state sun hours.',
    anchor: 'Solar panel calculator for system size and panel count',
    cluster: c,
    related: ['solar-savings-calculator', 'solar-payback-calculator', 'roofing-calculator'],
    status: 'full',
  },
  {
    slug: 'solar-savings-calculator',
    name: 'Solar Savings Calculator',
    blurb: 'First-year and 25-year bill savings by state, with rate increases and net metering.',
    anchor: 'Solar savings calculator with state electricity rates',
    cluster: c,
    related: ['solar-payback-calculator', 'solar-panel-calculator', 'roofing-calculator'],
    status: 'full',
  },
  {
    slug: 'solar-payback-calculator',
    name: 'Solar Payback Calculator',
    blurb: 'Payback years and simple ROI from installed price, incentives and yearly savings.',
    anchor: 'Solar payback calculator for break-even years and ROI',
    cluster: c,
    related: ['solar-savings-calculator', 'solar-panel-calculator', 'roofing-calculator'],
    status: 'full',
  },
];
