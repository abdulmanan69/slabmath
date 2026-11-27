import { fmt, fmtMoney0, fmtPct, fmtUpTo } from '@/lib/format';
import { SOLAR_RESOURCE } from '@/lib/data/solar-resource-2020';
import { RESIDENTIAL_PRICE_CENTS } from '@/lib/data/solar-electricity-2025';
import { RESIDENTIAL_MEDIAN_SYSTEM_KW } from '@/lib/data/solar-costs-2025';
import {
  DEFAULT_DEGRADATION_PCT,
  DEFAULT_LOSSES_PCT,
  PVWATTS_URL,
  resolveSunHours,
  savingsByYear,
  stateName,
  stateOptions,
} from '@/lib/math/solar';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const sites = SOLAR_RESOURCE.value;
const prices = RESIDENTIAL_PRICE_CENTS.value;
const YEARS = 25;
const cents = (c: number) => `${fmt(c, 2)}¢`;

const config: SimpleConfig = {
  title: 'Solar savings',
  fields: [
    { kind: 'select', id: 'state', label: 'State', default: 'FL', options: stateOptions(sites) },
    {
      kind: 'number',
      id: 'size',
      label: 'System size',
      unit: 'kW',
      unitSpoken: 'kilowatts',
      default: String(RESIDENTIAL_MEDIAN_SYSTEM_KW.value),
      rule: 'positive',
      max: 1000,
      hint: 'The 2025 U.S. median home system was 7.7 kW (Berkeley Lab).',
    },
    {
      kind: 'number',
      id: 'rate',
      label: 'Your electricity rate (optional)',
      unit: '¢/kWh',
      unitSpoken: 'cents per kilowatt-hour',
      default: '',
      optionalAs: 0,
      rule: 'positive',
      max: 200,
      hint: "Leave blank for your state's 2025 average residential rate (EIA).",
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
      id: 'credit',
      label: 'Net-metering credit share',
      unit: '%',
      unitSpoken: 'percent',
      default: '100',
      rule: 'nonneg',
      max: 100,
      hint: '100% means every solar kWh is worth a full-price kWh. Under net billing, use a blend below 100%.',
    },
    {
      kind: 'number',
      id: 'psh',
      label: 'Peak sun hours (optional)',
      unit: 'hr/day',
      unitSpoken: 'hours per day',
      default: '',
      optionalAs: 0,
      rule: 'positive',
      max: 12,
      hint: "Leave blank for NREL's figure for your state.",
    },
    {
      kind: 'number',
      id: 'losses',
      label: 'System losses',
      unit: '%',
      unitSpoken: 'percent',
      default: String(DEFAULT_LOSSES_PCT),
      rule: 'nonneg',
      max: 60,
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
      hint: 'NREL field studies put the median at 0.5% a year.',
    },
  ],
  compute: (v) => {
    const state = String(v.state);
    const sun = resolveSunHours(state, n(v.psh), sites);
    if (!sun.ok) return { error: sun.error };
    const ownRate = n(v.rate) > 0;
    const rateCents = ownRate ? n(v.rate) : prices[state];
    const size = n(v.size);
    const credit = n(v.credit);
    const rows = savingsByYear({
      systemKw: size,
      peakSunHours: sun.psh,
      lossesPct: n(v.losses),
      rateCents,
      escalationPct: n(v.escalation),
      creditSharePct: credit,
      degradationPct: n(v.degradation),
      years: YEARS,
    });
    const first = rows[0];
    const last = rows[rows.length - 1];
    const name = stateName(state);
    const notes: string[] = [];
    if (sun.from === 'nrel' && sun.site) notes.push(`Sun hours: NREL PVWatts for ${sun.site.city}, 20° roof facing south.`);
    else if (!sun.site) notes.push(`NREL figures for ${name} aren't loaded here. Your sun hours come from you; PVWatts gives them for any address: ${PVWATTS_URL}`);
    notes.push(
      ownRate
        ? `Rate: your ${cents(rateCents)} per kWh. ${name}'s 2025 average was ${cents(prices[state])} (EIA).`
        : `Rate: ${name}'s 2025 average residential price, ${cents(rateCents)} per kWh (EIA). Your bill's all-in rate may differ.`,
    );
    notes.push('Production beyond your yearly use may earn less than this credit share, or nothing. Size to your use.');
    if (credit === 0) notes.push('A 0% credit share means no bill savings at all. Check the figure.');
    return {
      hero: { label: 'First-year savings', value: fmtMoney0(first.savings) },
      stats: [
        { label: `${YEARS}-year savings`, value: fmtMoney0(last.cumulative), sub: 'before system cost', highlight: true },
        { label: 'Monthly savings, year 1', value: fmtMoney0(first.savings / 12) },
        { label: 'First-year production', value: `${fmt(first.kwh)} kWh`, sub: `${fmtUpTo(sun.psh, 2)} peak sun hours` },
        { label: 'Rate in year 1', value: cents(rateCents), sub: ownRate ? 'your rate' : `${name} 2025 average` },
        { label: `Rate in year ${YEARS}`, value: cents(last.rateCents), sub: `at ${fmtPct(n(v.escalation), 2)} a year` },
        { label: `Savings in year ${YEARS}`, value: fmtMoney0(last.savings), sub: `${fmt(last.kwh)} kWh` },
      ],
      summary: `A ${fmtUpTo(size, 2)} kW system in ${name} makes about ${fmt(first.kwh)} kWh in year one. At ${cents(rateCents)} and a ${fmtPct(credit, 0)} credit, that saves ${fmtMoney0(first.savings)} the first year and ${fmtMoney0(last.cumulative)} over ${YEARS} years.`,
      table: {
        caption: 'Savings by year',
        columns: ['Year', 'Production', 'Rate', 'Savings', 'Cumulative'],
        rows: rows.map((r) => [String(r.year), `${fmt(r.kwh)} kWh`, cents(r.rateCents), fmtMoney0(r.savings), fmtMoney0(r.cumulative)]),
      },
      notes,
    };
  },
};

export default config;
