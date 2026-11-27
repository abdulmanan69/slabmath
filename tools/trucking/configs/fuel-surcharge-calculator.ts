import { fmt, fmtMoney, fmtPct } from '@/lib/format';
import { DIESEL_US_WEEKLY } from '@/lib/data/trucking-2026';
import { fuelSurcharge, surchargeSchedule, type SurchargeMethod } from '@/lib/math/trucking';
import { ceilSafe } from '@/lib/concrete';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const perMi = (x: number) => `$${fmt(x, 3)}`;
const diesel = DIESEL_US_WEEKLY.value;

const config: SimpleConfig = {
  title: 'Fuel surcharge',
  fields: [
    {
      kind: 'number',
      id: 'current',
      label: 'Current diesel price',
      prefix: '$',
      unit: '/gal',
      unitSpoken: 'per gallon',
      default: String(diesel.pricePerGal),
      rule: 'positive',
      max: 20,
      hint: `EIA U.S. weekly average, week of ${diesel.weekLabel}. Use the index and week your contract names.`,
    },
    {
      kind: 'number',
      id: 'base',
      label: 'Base (peg) price',
      prefix: '$',
      unit: '/gal',
      unitSpoken: 'per gallon',
      default: '1.25',
      rule: 'nonneg',
      max: 20,
      hint: 'Example. The fuel price already built into your linehaul rate. It is in the shipper’s fuel schedule.',
    },
    {
      kind: 'number',
      id: 'mpg',
      label: 'MPG in the schedule',
      unit: 'MPG',
      unitSpoken: 'miles per gallon',
      default: '6',
      rule: 'positive',
      max: 20,
      hint: 'Use the MPG written into the schedule. No schedule? Use your truck’s real average.',
    },
    { kind: 'number', id: 'miles', label: 'Loaded miles', unit: 'mi', unitSpoken: 'miles', default: '500', rule: 'positive', max: 10000 },
    {
      kind: 'number',
      id: 'linehaul',
      label: 'Linehaul rate per mile',
      prefix: '$',
      unit: '/mi',
      unitSpoken: 'per mile',
      default: '2.50',
      rule: 'nonneg',
      max: 50,
      optionalAs: 0,
      hint: 'Rate before fuel. Needed for the percent view. Leave blank if you only bill per mile.',
    },
    {
      kind: 'select',
      id: 'method',
      label: 'How your contract bills fuel',
      default: 'per-mile',
      options: [
        { value: 'per-mile', label: 'Per mile: (current − base) ÷ MPG' },
        { value: 'percent', label: 'Percent of linehaul' },
      ],
    },
    {
      kind: 'number',
      id: 'pct',
      label: 'Surcharge percent from your schedule',
      unit: '%',
      unitSpoken: 'percent',
      default: '',
      rule: 'nonneg',
      max: 200,
      optionalAs: 0,
      hint: 'Percent method only. Look up this week’s diesel price on the shipper’s table.',
    },
  ],
  compute: (v) => {
    const method = v.method as SurchargeMethod;
    if (method === 'percent' && n(v.linehaul) <= 0) {
      return { error: 'Enter the linehaul rate per mile to use the percent method.', field: 'linehaul' };
    }
    if (method === 'percent' && n(v.pct) <= 0) {
      return { error: 'Enter the surcharge percent from your schedule, or switch to the per-mile method.', field: 'pct' };
    }
    const r = fuelSurcharge({
      currentPrice: n(v.current),
      basePrice: n(v.base),
      mpg: n(v.mpg),
      loadedMiles: n(v.miles),
      linehaulPerMile: n(v.linehaul),
      method,
      pct: n(v.pct),
    });

    const rows = surchargeSchedule(n(v.current), n(v.base), n(v.mpg)).map((s) => [
      `$${fmt(s.price, 3)}`,
      perMi(s.perMile),
      fmtMoney(s.perMile * n(v.miles)),
      ...(n(v.linehaul) > 0 ? [fmtPct((s.perMile / n(v.linehaul)) * 100, 1)] : []),
    ]);
    const columns = ['Diesel price', 'Surcharge per mile', `Per ${fmt(n(v.miles))}-mile load`, ...(n(v.linehaul) > 0 ? ['Percent of linehaul'] : [])];

    const notes: string[] = [];
    if (r.belowBase) notes.push('Diesel is at or below the base price, so the formula owes no surcharge.');
    notes.push(`The base rate already covers ${perMi(n(v.base) / n(v.mpg))} a mile of fuel. The surcharge pays the difference up to today’s ${perMi(n(v.current) / n(v.mpg))}.`);

    const stats: { label: string; value: string; sub?: string; highlight?: boolean }[] = [
      method === 'percent'
        ? { label: 'Formula surcharge for this load', value: fmtMoney(r.perLoadFormula), sub: `${perMi(r.perMile)} a mile × ${fmt(n(v.miles))} loaded miles` }
        : { label: 'Surcharge for this load', value: fmtMoney(r.perLoadFormula), sub: `${fmt(n(v.miles))} loaded miles`, highlight: true },
    ];
    if (r.pctOfLinehaul !== null) {
      stats.push({ label: 'Same thing as a percent', value: fmtPct(r.pctOfLinehaul, 1), sub: `of a ${fmtMoney(n(v.linehaul))} linehaul rate` });
    }
    if (r.perLoadPercent !== null && r.gapVsFormula !== null) {
      stats.push({
        label: r.gapVsFormula >= 0 ? 'Schedule pays over the formula' : 'Schedule pays under the formula',
        value: fmtMoney(Math.abs(r.gapVsFormula)),
        sub: 'percent method vs (current − base) ÷ MPG',
      });
    }
    stats.push(
      { label: 'Gallons for the trip', value: fmt(ceilSafe(r.gallons)), sub: `at ${fmt(n(v.mpg), 1)} MPG` },
      { label: 'Fuel cost at today’s price', value: fmtMoney(r.fuelCostNow), sub: `${fmtMoney(r.fuelCostAtBase)} at the base price` },
    );

    const summary =
      method === 'percent'
        ? `Bill ${fmtMoney(r.billed)} in fuel on this load at ${fmtPct(n(v.pct), 2)} of linehaul. The straight formula says ${fmtMoney(r.perLoadFormula)}, so the schedule ${r.gapVsFormula! >= 0 ? 'pays' : 'shorts you'} ${fmtMoney(Math.abs(r.gapVsFormula!))}.`
        : r.belowBase
          ? 'Diesel is at or under the base price, so there is no surcharge this week.'
          : `Add ${perMi(r.perMile)} a loaded mile for fuel. On ${fmt(n(v.miles))} miles that's ${fmtMoney(r.perLoadFormula)} on top of the linehaul.`;

    return {
      hero:
        method === 'percent'
          ? { label: `Fuel surcharge for this load at ${fmtPct(n(v.pct), 2)}`, value: fmtMoney(r.billed) }
          : { label: 'Fuel surcharge per mile', value: perMi(r.perMile), unit: 'per mile' },
      stats,
      summary,
      table: { caption: 'Surcharge schedule', columns, rows },
      notes,
    };
  },
};

export default config;
