import { fmt, fmtMoney0, fmtPct, fmtUpTo } from '@/lib/format';
import { SOLAR_RESOURCE } from '@/lib/data/solar-resource-2020';
import { US_AVG_RESIDENTIAL_KWH } from '@/lib/data/solar-electricity-2025';
import { RESIDENTIAL_MODULE_EFFICIENCY_PCT, RESIDENTIAL_PRICE_PER_WATT } from '@/lib/data/solar-costs-2025';
import { DEFAULT_LOSSES_PCT, PVWATTS_URL, resolveSunHours, sizeSystem, stateName, stateOptions } from '@/lib/math/solar';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const sites = SOLAR_RESOURCE.value;
const pricePerW = RESIDENTIAL_PRICE_PER_WATT.value.allHostOwned;

const config: SimpleConfig = {
  title: 'Solar system size',
  fields: [
    { kind: 'select', id: 'state', label: 'State', default: 'FL', options: stateOptions(sites) },
    {
      kind: 'number',
      id: 'usage',
      label: 'Yearly electricity use',
      unit: 'kWh',
      unitSpoken: 'kilowatt-hours',
      default: '10500',
      rule: 'positive',
      max: 1000000,
      hint: `Add up 12 months of bills. The 2025 U.S. average was ${fmt(US_AVG_RESIDENTIAL_KWH.value.kwh)} kWh per home (EIA).`,
    },
    {
      kind: 'number',
      id: 'offset',
      label: 'Share of use to cover',
      unit: '%',
      unitSpoken: 'percent',
      default: '100',
      rule: 'positive',
      max: 200,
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
      hint: "Leave blank for NREL's figure for your state. For your exact roof, use PVWatts.",
    },
    {
      kind: 'number',
      id: 'panelW',
      label: 'Panel rating',
      unit: 'W',
      unitSpoken: 'watts',
      default: '400',
      rule: 'positive',
      min: 50,
      max: 1000,
      hint: 'On the spec sheet as Pmax or rated power.',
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
      hint: 'Heat, inverter, wiring and dirt. Add more for shade.',
    },
    {
      kind: 'number',
      id: 'eff',
      label: 'Panel efficiency',
      unit: '%',
      unitSpoken: 'percent',
      default: String(RESIDENTIAL_MODULE_EFFICIENCY_PCT.value),
      rule: 'positive',
      min: 5,
      max: 30,
      hint: '2025 median for home systems: 21.3% (Berkeley Lab).',
    },
  ],
  compute: (v) => {
    const state = String(v.state);
    const sun = resolveSunHours(state, n(v.psh), sites);
    if (!sun.ok) return { error: sun.error };
    const usage = n(v.usage);
    const offset = n(v.offset);
    const panelW = n(v.panelW);
    const r = sizeSystem({
      annualKwh: usage,
      offsetPct: offset,
      peakSunHours: sun.psh,
      lossesPct: n(v.losses),
      panelWatts: panelW,
      efficiencyPct: n(v.eff),
    });
    const name = stateName(state);
    const notes: string[] = [];
    if (sun.from === 'nrel' && sun.site) {
      notes.push(
        `Sun hours: NREL PVWatts for ${sun.site.city}, on a 20° roof facing south. PVWatts puts 1 kW there at ${fmt(sun.site.kwhPerKw)} kWh a year; this estimate uses ${fmt(r.kwhPerKw)}.`,
      );
    } else if (!sun.site) {
      notes.push(`Using your ${fmtUpTo(sun.psh, 2)} sun hours. NREL figures for ${name} aren't loaded here; PVWatts gives them for any address: ${PVWATTS_URL}`);
    } else {
      notes.push(`Using your ${fmtUpTo(sun.psh, 2)} sun hours instead of NREL's ${fmtUpTo(sun.site.psh, 2)} for ${sun.site.city}.`);
    }
    notes.push('Roof area is panel footprint only. Fire-code walkways, vents and edge setbacks take more.');
    notes.push(`Price uses the 2025 U.S. median of $${fmtUpTo(pricePerW, 2)}/W before incentives. The federal §25D credit doesn't apply to systems installed in 2026.`);
    return {
      hero: { label: 'System size', value: fmt(r.systemKw, 2), unit: 'kW' },
      stats: [
        { label: 'Panels', value: fmt(r.panels), sub: `${fmt(panelW)} W each`, highlight: true },
        { label: 'Yearly production', value: `${fmt(r.annualKwh)} kWh`, sub: `covers ${fmtPct(r.offsetPct, 0)} of your use` },
        { label: 'Roof area for panels', value: `${fmt(r.arraySqFt)} sq ft`, sub: `${fmtUpTo(r.panelSqFt, 1)} sq ft per panel` },
        { label: 'Exact size needed', value: `${fmt(r.systemKwExact, 2)} kW`, sub: `for ${fmt(r.targetKwh)} kWh a year` },
        { label: 'Peak sun hours', value: fmtUpTo(sun.psh, 2), sub: sun.from === 'nrel' ? `NREL, ${sun.site?.city}` : 'your entry' },
        { label: 'Rough installed price', value: fmtMoney0(r.systemKw * 1000 * pricePerW), sub: 'before incentives' },
      ],
      summary: `To cover ${fmtPct(offset, 0)} of ${fmt(usage)} kWh in ${name}, you need about ${fmt(r.systemKwExact, 2)} kW. That's ${fmt(r.panels)} panels at ${fmt(panelW)} W, a ${fmt(r.systemKw, 2)} kW system making about ${fmt(r.annualKwh)} kWh a year.`,
      notes,
    };
  },
};

export default config;
