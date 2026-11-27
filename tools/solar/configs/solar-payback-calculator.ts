import { fmtMoney0, fmtPct, fmtUpTo } from '@/lib/format';
import { RESIDENTIAL_MEDIAN_SYSTEM_KW, RESIDENTIAL_PRICE_PER_WATT } from '@/lib/data/solar-costs-2025';
import { RESIDENTIAL_CLEAN_ENERGY_CREDIT } from '@/lib/data/solar-credit-2026';
import { DEFAULT_DEGRADATION_PCT, bucketYears, solarPayback } from '@/lib/math/solar';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const price = RESIDENTIAL_PRICE_PER_WATT.value;
const credit = RESIDENTIAL_CLEAN_ENERGY_CREDIT.value;

/** Matches the solar savings calculator's default first year: 7.7 kW in Florida. */
export const DEFAULT_FIRST_YEAR_SAVINGS = 1850;

const config: SimpleConfig = {
  title: 'Solar payback',
  fields: [
    {
      kind: 'number',
      id: 'size',
      label: 'System size',
      unit: 'kW',
      unitSpoken: 'kilowatts',
      default: String(RESIDENTIAL_MEDIAN_SYSTEM_KW.value),
      rule: 'positive',
      max: 1000,
    },
    {
      kind: 'number',
      id: 'cpw',
      label: 'Installed price per watt',
      prefix: '$',
      unit: '/W',
      unitSpoken: 'dollars per watt',
      default: price.allHostOwned.toFixed(2),
      rule: 'positive',
      max: 20,
      hint: `2025 U.S. median before incentives: $${price.allHostOwned.toFixed(2)}/W, or $${price.cashPurchase.toFixed(2)}/W paid in cash (Berkeley Lab). Use your quote.`,
    },
    {
      kind: 'number',
      id: 'incentives',
      label: 'Incentives',
      prefix: '$',
      default: '0',
      rule: 'nonneg',
      hint: "State, utility or local rebates and credits. The federal §25D credit doesn't apply to systems installed in 2026.",
    },
    {
      kind: 'number',
      id: 'savings',
      label: 'First-year bill savings',
      prefix: '$',
      default: String(DEFAULT_FIRST_YEAR_SAVINGS),
      rule: 'positive',
      hint: 'From the solar savings calculator or your installer’s proposal.',
    },
    {
      kind: 'number',
      id: 'escalation',
      label: 'Rate increase per year',
      unit: '%',
      unitSpoken: 'percent',
      default: '3',
      rule: 'any',
      min: -10,
      max: 20,
      hint: 'U.S. home rates rose 3.1% a year from 2015 to 2025 (EIA).',
    },
    {
      kind: 'number',
      id: 'degradation',
      label: 'Panel output loss per year',
      unit: '%',
      unitSpoken: 'percent',
      default: String(DEFAULT_DEGRADATION_PCT),
      rule: 'nonneg',
      max: 5,
    },
    {
      kind: 'number',
      id: 'years',
      label: 'Years to compare',
      unit: 'yr',
      unitSpoken: 'years',
      default: '25',
      rule: 'int-positive',
      max: 40,
    },
  ],
  compute: (v) => {
    const years = n(v.years);
    const r = solarPayback({
      systemKw: n(v.size),
      costPerWatt: n(v.cpw),
      incentives: n(v.incentives),
      firstYearSavings: n(v.savings),
      escalationPct: n(v.escalation),
      degradationPct: n(v.degradation),
      years,
    });
    if (r.netCost <= 0) {
      return { error: `Incentives cover the whole ${fmtMoney0(r.grossCost)} price, so there's nothing to pay back. Check the incentives.`, field: 'incentives' };
    }
    const pb = r.paybackYears;
    const buckets = bucketYears(r.rows, 30);
    const notes = [
      'Simple payback: no loan interest, no discounting, no inverter replacement or upkeep. Add those and payback runs longer.',
      credit.available
        ? `Federal §25D credit: ${credit.ratePct}% of cost. Enter it under incentives.`
        : `No federal §25D credit for homeowner systems installed after Dec 31, 2025 (IRS). It was ${credit.priorRatePct}% through 2025.`,
    ];
    if (pb !== null && pb > 25) notes.push('Payback past 25 years outlasts most panel warranties. Treat it as a warning sign.');
    return {
      hero: pb === null ? { label: 'Payback', value: `Over ${years}`, unit: 'years' } : { label: 'Payback', value: fmtUpTo(pb, 1), unit: 'years' },
      stats: [
        { label: 'Net cost', value: fmtMoney0(r.netCost), sub: `${fmtMoney0(r.grossCost)} before incentives`, highlight: true },
        { label: `${years}-year savings`, value: fmtMoney0(r.totalSavings) },
        { label: r.netGain >= 0 ? `Gain after ${years} years` : `Short after ${years} years`, value: fmtMoney0(Math.abs(r.netGain)) },
        { label: 'Simple ROI', value: fmtPct(r.roiPct, 0), sub: `over ${years} years` },
        { label: `Savings in year ${years}`, value: fmtMoney0(r.rows[r.rows.length - 1].savings) },
      ],
      summary:
        pb === null
          ? `You pay ${fmtMoney0(r.netCost)} after incentives and save ${fmtMoney0(r.totalSavings)} in ${years} years, so the system doesn't pay for itself in that time.`
          : `You pay ${fmtMoney0(r.netCost)} after incentives. Saving ${fmtMoney0(n(v.savings))} the first year, you break even in about ${fmtUpTo(pb, 1)} years and end ${fmtMoney0(Math.abs(r.netGain))} ${r.netGain >= 0 ? 'ahead' : 'short'} after ${years} years.`,
      table: {
        caption: buckets.length < r.rows.length ? 'Cumulative savings, grouped by years' : 'Cumulative savings by year',
        columns: ['Year', 'Savings', 'Cumulative savings', 'Net position'],
        rows: buckets.map((b) => [b.label, fmtMoney0(b.savings), fmtMoney0(b.cumulative), fmtMoney0(b.net)]),
      },
      notes,
    };
  },
};

export default config;
