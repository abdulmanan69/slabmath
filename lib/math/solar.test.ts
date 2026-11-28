import { describe, expect, it } from 'vitest';
import { runConfig } from '../validate';
import { SOLAR_RESOURCE } from '../data/solar-resource-2020';
import { RESIDENTIAL_PRICE_CENTS } from '../data/solar-electricity-2025';
import { RESIDENTIAL_CLEAN_ENERGY_CREDIT } from '../data/solar-credit-2026';
import type { SimpleOutput } from '../../tools/types';
import panelConfig from '../../tools/solar/configs/solar-panel-calculator';
import savingsConfig from '../../tools/solar/configs/solar-savings-calculator';
import paybackConfig, { DEFAULT_FIRST_YEAR_SAVINGS } from '../../tools/solar/configs/solar-payback-calculator';
import {
  DEFAULT_LOSSES_PCT,
  STATES,
  bucketYears,
  kwhPerKwYear,
  panelAreaSqFt,
  resolveSunHours,
  savingsByYear,
  sizeSystem,
  solarPayback,
  stateOptions,
  type PaybackInput,
  type SavingsInput,
} from './solar';

function out(config: Parameters<typeof runConfig>[0], overrides: Parameters<typeof runConfig>[1] = {}): SimpleOutput {
  const r = runConfig(config, overrides);
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.output as SimpleOutput;
}
function errors(config: Parameters<typeof runConfig>[0], overrides: Parameters<typeof runConfig>[1] = {}) {
  const r = runConfig(config, overrides);
  if (r.ok) throw new Error('expected errors');
  return r.errors;
}
const stat = (o: SimpleOutput, label: string | RegExp) => o.stats.find((s) => (typeof label === 'string' ? s.label === label : label.test(s.label)))?.value;

const sites = SOLAR_RESOURCE.value;
const missing = STATES.find((s) => !sites[s.code])?.code;

/* ------------------------------------------------------------------ */

describe('building blocks', () => {
  it('kWh per kW = sun hours × 365 × (1 − losses)', () => {
    expect(kwhPerKwYear(5, 20)).toBeCloseTo(1460, 6);
    expect(kwhPerKwYear(4, 0)).toBeCloseTo(1460, 6);
  });

  it('panel area from rating and efficiency', () => {
    // 400 W / (1,000 W/m² × 0.213) = 1.878 m² = 20.21 sq ft
    expect(panelAreaSqFt(400, 21.3)).toBeCloseTo(20.21, 2);
    expect(panelAreaSqFt(400, 20)).toBeCloseTo(21.53, 2);
  });

  it('every state is listed once, and states without NREL data say so', () => {
    expect(STATES).toHaveLength(51);
    expect(new Set(STATES.map((s) => s.code)).size).toBe(51);
    const opts = stateOptions(sites);
    for (const o of opts) {
      if (sites[o.value]) expect(o.label).not.toMatch(/enter sun hours/);
      else expect(o.label).toMatch(/enter sun hours/);
    }
  });

  it('EIA price table covers all 50 states plus DC', () => {
    for (const s of STATES) expect(RESIDENTIAL_PRICE_CENTS.value[s.code], s.code).toBeGreaterThan(0);
  });

  it('the default 23% losses matches what the copy claims against NREL PVWatts output', () => {
    // Copy: within 5% for 47 of 50 cities; Birmingham, Little Rock and Charleston WV run 5 to 7% high.
    const over5: string[] = [];
    for (const [code, s] of Object.entries(sites)) {
      const dev = kwhPerKwYear(s.psh, DEFAULT_LOSSES_PCT) / s.kwhPerKw - 1;
      expect(Math.abs(dev), `${code} ${s.city}`).toBeLessThan(0.075);
      if (Math.abs(dev) >= 0.05) {
        expect(dev, `${code} ${s.city} runs high, not low`).toBeGreaterThan(0);
        over5.push(code);
      }
    }
    expect(Object.keys(sites)).toHaveLength(50);
    expect(over5.sort()).toEqual(['AL', 'AR', 'WV']);
  });

  it('every state but Alaska is loaded; Alaska asks for sun hours', () => {
    expect(STATES.filter((s) => !sites[s.code]).map((s) => s.code)).toEqual(['AK']);
  });

  it('§25D is off for 2026 installs', () => {
    expect(RESIDENTIAL_CLEAN_ENERGY_CREDIT.year).toBe(2026);
    expect(RESIDENTIAL_CLEAN_ENERGY_CREDIT.value.available).toBe(false);
    expect(RESIDENTIAL_CLEAN_ENERGY_CREDIT.value.ratePct).toBe(0);
  });
});

describe('resolveSunHours', () => {
  it("uses the state's NREL figure when the override is blank", () => {
    const r = resolveSunHours('FL', 0, sites);
    expect(r.ok && r.from).toBe('nrel');
    expect(r.ok && r.psh).toBe(sites.FL.psh);
  });
  it('the user override wins', () => {
    const r = resolveSunHours('FL', 4.2, sites);
    expect(r.ok && r.psh).toBe(4.2);
    expect(r.ok && r.from).toBe('user');
  });
  it('asks for sun hours when a state has no figure', () => {
    const r = resolveSunHours('ZZ', 0, sites);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/PVWatts/);
  });
});

/* ------------------------------------------------------------------ */

describe('sizeSystem', () => {
  it('normal: 10,500 kWh at 5.63 sun hours, 23% losses, 400 W panels', () => {
    const r = sizeSystem({ annualKwh: 10500, offsetPct: 100, peakSunHours: 5.63, lossesPct: 23, panelWatts: 400, efficiencyPct: 21.3 });
    expect(r.kwhPerKw).toBeCloseTo(1582.3, 1); // 5.63 × 365 × 0.77
    expect(r.systemKwExact).toBeCloseTo(6.636, 3);
    expect(r.panels).toBe(17); // 16.59 rounds up
    expect(r.systemKw).toBeCloseTo(6.8, 9);
    expect(r.annualKwh).toBeCloseTo(10759.7, 1); // 6.8 × 1,582.31
    expect(r.arraySqFt).toBe(344); // 17 × 20.21 = 343.6, rounded up
  });

  it('boundary: an exact panel multiple does not add a panel', () => {
    // 5 × 365 × 0.8 = 1,460 kWh per kW; 5,840 kWh needs exactly 4 kW = 10 × 400 W
    const r = sizeSystem({ annualKwh: 5840, offsetPct: 100, peakSunHours: 5, lossesPct: 20, panelWatts: 400, efficiencyPct: 20 });
    expect(r.panels).toBe(10);
    expect(r.offsetPct).toBeCloseTo(100, 9);
  });

  it('boundary: a tiny load still gets one panel', () => {
    const r = sizeSystem({ annualKwh: 1, offsetPct: 1, peakSunHours: 5, lossesPct: 20, panelWatts: 400, efficiencyPct: 20 });
    expect(r.panels).toBe(1);
  });

  it('offset scales the target', () => {
    const half = sizeSystem({ annualKwh: 10000, offsetPct: 50, peakSunHours: 5, lossesPct: 20, panelWatts: 400, efficiencyPct: 20 });
    expect(half.targetKwh).toBe(5000);
  });
});

describe('savingsByYear', () => {
  const base: SavingsInput = {
    systemKw: 1,
    peakSunHours: 5,
    lossesPct: 20,
    rateCents: 10,
    escalationPct: 0,
    creditSharePct: 100,
    degradationPct: 0,
    years: 25,
  };

  it('normal: flat rate, no degradation', () => {
    const rows = savingsByYear(base);
    expect(rows).toHaveLength(25);
    expect(rows[0].kwh).toBeCloseTo(1460, 6);
    expect(rows[0].savings).toBeCloseTo(146, 6);
    expect(rows[24].cumulative).toBeCloseTo(3650, 6);
  });

  it('compounds escalation and degradation from year 2', () => {
    const rows = savingsByYear({ ...base, escalationPct: 3, degradationPct: 0.5 });
    expect(rows[0].rateCents).toBe(10);
    expect(rows[1].rateCents).toBeCloseTo(10.3, 9);
    expect(rows[1].kwh).toBeCloseTo(1460 * 0.995, 6);
    expect(rows[1].savings).toBeCloseTo(1460 * 0.995 * 0.103, 6);
  });

  it('boundary: credit share scales savings, and 0% saves nothing', () => {
    expect(savingsByYear({ ...base, creditSharePct: 50 })[0].savings).toBeCloseTo(73, 6);
    expect(savingsByYear({ ...base, creditSharePct: 0 })[24].cumulative).toBe(0);
  });
});

describe('solarPayback', () => {
  const base: PaybackInput = {
    systemKw: 5,
    costPerWatt: 2,
    incentives: 0,
    firstYearSavings: 1000,
    escalationPct: 0,
    degradationPct: 0,
    years: 25,
  };

  it('normal: $10,000 net, $1,000 a year flat pays back in exactly 10 years', () => {
    const r = solarPayback(base);
    expect(r.grossCost).toBe(10000);
    expect(r.netCost).toBe(10000);
    expect(r.paybackYears).toBeCloseTo(10, 9);
    expect(r.totalSavings).toBe(25000);
    expect(r.netGain).toBe(15000);
    expect(r.roiPct).toBeCloseTo(150, 9);
  });

  it('interpolates inside the payback year and subtracts incentives', () => {
    const r = solarPayback({ ...base, incentives: 1500 });
    expect(r.netCost).toBe(8500);
    expect(r.paybackYears).toBeCloseTo(8.5, 9);
  });

  it('escalation shortens payback', () => {
    const flat = solarPayback(base).paybackYears!;
    const rising = solarPayback({ ...base, escalationPct: 3 }).paybackYears!;
    expect(rising).toBeLessThan(flat);
  });

  it('boundary: no payback inside the horizon returns null and a negative ROI', () => {
    const r = solarPayback({ ...base, firstYearSavings: 100, years: 20 });
    expect(r.paybackYears).toBeNull();
    expect(r.roiPct).toBeCloseTo(-80, 9);
  });
});

describe('bucketYears', () => {
  const rows = (n: number) => solarPayback({ systemKw: 1, costPerWatt: 1, incentives: 0, firstYearSavings: 100, escalationPct: 0, degradationPct: 0, years: n }).rows;

  it('keeps one row per year up to 30 years', () => {
    const b = bucketYears(rows(30));
    expect(b).toHaveLength(30);
    expect(b[0].label).toBe('1');
  });

  it('boundary: 31 to 40 years group in pairs and stay at 30 rows or fewer', () => {
    const b31 = bucketYears(rows(31));
    expect(b31).toHaveLength(16);
    expect(b31[15].label).toBe('31');
    const b40 = bucketYears(rows(40));
    expect(b40).toHaveLength(20);
    expect(b40[0].label).toBe('1–2');
    expect(b40[0].savings).toBe(200);
    expect(b40[19].cumulative).toBe(4000);
  });
});

/* ------------------------------------------------------------------ */

describe('solar-panel-calculator config', () => {
  it('defaults: Florida, 10,500 kWh, 400 W panels', () => {
    const o = out(panelConfig);
    expect(o.hero.value).toBe('6.80');
    expect(stat(o, 'Panels')).toBe('17');
    expect(stat(o, 'Roof area for panels')).toBe('344 sq ft');
    expect(o.notes?.join(' ')).toMatch(/Orlando/);
  });

  it('boundary: a sun-hours override replaces the state figure', () => {
    const o = out(panelConfig, { psh: '4' });
    expect(stat(o, 'Peak sun hours')).toBe('4');
  });

  it.skipIf(!missing)('a state without NREL data asks for sun hours, then works with them', () => {
    expect(errors(panelConfig, { state: missing! })._form).toMatch(/PVWatts/);
    expect(errors(savingsConfig, { state: missing! })._form).toMatch(/PVWatts/);
    expect(out(panelConfig, { state: missing!, psh: '4.5' }).notes?.join(' ')).toMatch(/pvwatts\.nlr\.gov/);
  });

  it('invalid: zero use, oversized panels and blank efficiency', () => {
    expect(errors(panelConfig, { usage: '0' }).usage).toBeDefined();
    expect(errors(panelConfig, { panelW: '1200' }).panelW).toBeDefined();
    expect(errors(panelConfig, { eff: '' }).eff).toBeDefined();
  });
});

describe('solar-savings-calculator config', () => {
  it('defaults: 7.7 kW in Florida at the 2025 EIA rate', () => {
    const o = out(savingsConfig);
    // 7.7 × 5.63 × 365 × 0.77 = 12,184 kWh × $0.1521 = $1,853
    expect(o.hero.value).toBe('$1,853');
    expect(stat(o, 'Rate in year 1')).toBe('15.21¢');
    expect(o.table?.rows).toHaveLength(25);
  });

  it('boundary: your own rate overrides the state average', () => {
    const o = out(savingsConfig, { rate: '30.42' });
    expect(o.hero.value).toBe('$3,706');
  });

  it('boundary: 0% credit share saves $0', () => {
    expect(out(savingsConfig, { credit: '0' }).hero.value).toBe('$0');
  });

  it('invalid: credit share over 100%, negative size', () => {
    expect(errors(savingsConfig, { credit: '120' }).credit).toBeDefined();
    expect(errors(savingsConfig, { size: '-3' }).size).toBeDefined();
  });

  it('the payback default first-year savings matches this default to within 1%', () => {
    const first = Number(out(savingsConfig).hero.value.replace(/[$,]/g, ''));
    expect(Math.abs(first - DEFAULT_FIRST_YEAR_SAVINGS) / first).toBeLessThan(0.01);
  });
});

describe('solar-payback-calculator config', () => {
  it('defaults: 7.7 kW at $3.60/W, no incentives', () => {
    const o = out(paybackConfig);
    expect(stat(o, 'Net cost')).toBe('$27,720');
    expect(o.hero.unit).toBe('years');
    expect(Number(o.hero.value)).toBeGreaterThan(10);
    expect(Number(o.hero.value)).toBeLessThan(15);
    expect(o.table?.rows).toHaveLength(25);
  });

  it('boundary: 40 years aggregates to 20 rows', () => {
    const o = out(paybackConfig, { years: '40' });
    expect(o.table?.rows.length).toBeLessThanOrEqual(30);
    expect(o.table?.rows[0][0]).toBe('1–2');
  });

  it('boundary: payback beyond the horizon says so', () => {
    const o = out(paybackConfig, { savings: '100', years: '10' });
    expect(o.hero.value).toBe('Over 10');
  });

  it('invalid: incentives that cover the whole price, and 41 years', () => {
    expect(errors(paybackConfig, { incentives: '30000' }).incentives).toMatch(/nothing to pay back/);
    expect(errors(paybackConfig, { years: '41' }).years).toBeDefined();
    expect(errors(paybackConfig, { cpw: '' }).cpw).toBeDefined();
  });
});
