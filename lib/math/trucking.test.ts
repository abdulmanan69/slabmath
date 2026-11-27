import { describe, expect, it } from 'vitest';
import { runConfig } from '../validate';
import { DIESEL_US_WEEKLY } from '../data/trucking-2026';
import type { SimpleOutput } from '../../tools/types';
import cpmConfig from '../../tools/trucking/configs/trucking-cost-per-mile-calculator';
import fscConfig from '../../tools/trucking/configs/fuel-surcharge-calculator';
import freightConfig from '../../tools/trucking/configs/freight-rate-calculator';
import { costPerMile, freightRate, fuelSurcharge, fuelSurchargePerMile, quoteUp, surchargeSchedule, type CostPerMileInput } from './trucking';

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

/* ------------------------------------------------------------------ */

const cpmBase: CostPerMileInput = {
  fixedMonthly: 4250,
  milesPerMonth: 10000,
  deadheadPct: 10,
  mpg: 6.5,
  dieselPrice: 5.695,
  maintPerMile: 0.2,
  tiresPerMile: 0.04,
  tollsMonthly: 200,
  driverPayPerMile: 0,
  ownerPayMonthly: 5000,
  marginPct: 15,
};

describe('quoteUp', () => {
  it('rounds up to the cent and leaves exact cents alone', () => {
    expect(quoteUp(2.290171)).toBe(2.3);
    expect(quoteUp(2.29)).toBe(2.29);
    expect(quoteUp(2.29 + 1e-12)).toBe(2.29);
  });
});

describe('costPerMile: defaults', () => {
  const r = costPerMile(cpmBase);
  it('splits fixed and variable cost per mile', () => {
    expect(r.fixedPerMile).toBeCloseTo(0.425, 6);
    expect(r.fuelPerMile).toBeCloseTo(5.695 / 6.5, 9);
    expect(r.tollsPerMile).toBeCloseTo(0.02, 9);
    expect(r.variablePerMile).toBeCloseTo(0.876154 + 0.24 + 0.02, 5);
    expect(r.operatingPerMile).toBeCloseTo(1.561154, 5);
  });
  it('total cost per mile includes owner pay: $2.06', () => {
    expect(r.ownerPayPerMile).toBeCloseTo(0.5, 9);
    expect(r.costPerMile).toBeCloseTo(2.061154, 5);
    expect(r.monthlyCost).toBeCloseTo(20611.54, 1);
  });
  it('break-even per loaded mile divides by paid miles and rounds up', () => {
    expect(r.loadedMiles).toBe(9000);
    expect(r.breakEvenLoaded).toBeCloseTo(2.290171, 5);
    expect(r.breakEvenQuote).toBe(2.3);
    expect(r.breakEvenLoadedBeforePay).toBeCloseTo(1.734615, 5);
  });
  it('target rate is margin on revenue, not markup', () => {
    expect(r.targetLoaded).toBeCloseTo(2.290171 / 0.85, 5);
    expect(r.targetQuote).toBe(2.7);
    expect(r.monthlyRevenueAtTarget).toBeCloseTo(24300, 6);
    expect(r.monthlyProfitAtTarget / r.monthlyRevenueAtTarget).toBeGreaterThanOrEqual(0.15);
  });
});

describe('costPerMile: boundaries', () => {
  it('0% deadhead and 0% margin: break-even equals cost per mile', () => {
    const r = costPerMile({ ...cpmBase, deadheadPct: 0, marginPct: 0 });
    expect(r.breakEvenLoaded).toBeCloseTo(r.costPerMile, 12);
    expect(r.targetLoaded).toBeCloseTo(r.costPerMile, 12);
  });
  it('hired driver pay adds straight to variable cost', () => {
    const r = costPerMile({ ...cpmBase, driverPayPerMile: 0.6, ownerPayMonthly: 0 });
    expect(r.variablePerMile).toBeCloseTo(1.136154 + 0.6, 5);
    expect(r.ownerPayPerMile).toBe(0);
  });
  it('refuses zero miles and 100% deadhead', () => {
    expect(() => costPerMile({ ...cpmBase, milesPerMonth: 0 })).toThrow(RangeError);
    expect(() => costPerMile({ ...cpmBase, deadheadPct: 100 })).toThrow(RangeError);
  });
  it('quotes never land under the exact rate', () => {
    for (const miles of [3000, 7777, 10000, 12345]) {
      for (const dh of [0, 7.5, 15, 33]) {
        for (const m of [0, 5, 12.5, 20]) {
          const r = costPerMile({ ...cpmBase, milesPerMonth: miles, deadheadPct: dh, marginPct: m });
          expect(r.breakEvenQuote).toBeGreaterThanOrEqual(r.breakEvenLoaded - 1e-9);
          expect(r.targetQuote).toBeGreaterThanOrEqual(r.targetLoaded - 1e-9);
          expect(r.targetQuote - r.targetLoaded).toBeLessThan(0.01 + 1e-9);
        }
      }
    }
  });
});

describe('cost per mile config', () => {
  it('defaults: $2.06 a mile, $2.30 break-even, $2.70 target', () => {
    const o = out(cpmConfig);
    expect(o.hero.value).toBe('$2.06');
    expect(stat(o, 'Break-even per loaded mile')).toBe('$2.30');
    expect(stat(o, /^Target rate/)).toBe('$2.70');
    expect(stat(o, 'Break-even before your pay')).toBe('$1.74');
    expect(o.table?.rows.length).toBeLessThanOrEqual(60);
    expect(o.table?.rows.at(-1)?.[2]).toBe('$2.061');
  });
  it('uses the EIA weekly diesel price as the default', () => {
    const f = cpmConfig.fields.find((x) => x.id === 'diesel');
    expect(f && 'default' in f ? f.default : '').toBe(String(DIESEL_US_WEEKLY.value.pricePerGal));
  });
  it('boundary: one fixed cost row, zero deadhead, margin and pay', () => {
    const o = out(cpmConfig, { fixed: [{ name: '', amount: '3000' }], deadhead: '0', margin: '0', ownerPay: '0' });
    // 0.30 fixed + 0.876 fuel + 0.24 maint/tires + 0.02 tolls = 1.436
    expect(o.hero.value).toBe('$1.44');
    expect(stat(o, 'Break-even per loaded mile')).toBe('$1.44');
    expect(stat(o, /^Target rate/)).toBe('$1.44');
    expect(o.notes?.some((x) => /Nobody is getting paid/.test(x))).toBe(true);
    expect(o.table?.rows[0][0]).toBe('Fixed cost 1');
  });
  it('invalid: zero miles, blank MPG, margin of 100%, negative row amount', () => {
    expect(errors(cpmConfig, { miles: '0' }).miles).toMatch(/greater than 0/);
    expect(errors(cpmConfig, { mpg: '' }).mpg).toMatch(/Enter/);
    expect(errors(cpmConfig, { margin: '100' }).margin).toMatch(/more than 90/);
    expect(errors(cpmConfig, { fixed: [{ name: 'Truck', amount: '-5' }] })['fixed.0.amount']).toMatch(/negative/);
  });
  it('invalid: no fixed cost rows', () => {
    expect(errors(cpmConfig, { fixed: [] }).fixed).toMatch(/at least 1 fixed cost/);
  });
});

/* ------------------------------------------------------------------ */

describe('fuel surcharge math', () => {
  it('(current - base) / MPG', () => {
    expect(fuelSurchargePerMile(5.695, 1.25, 6)).toBeCloseTo(0.740833, 6);
    expect(fuelSurchargePerMile(4, 1.2, 5)).toBeCloseTo(0.56, 12);
  });
  it('is 0 at or below the base, never negative', () => {
    expect(fuelSurchargePerMile(1.25, 1.25, 6)).toBe(0);
    expect(fuelSurchargePerMile(1, 1.25, 6)).toBe(0);
  });
  it('per load, percent view and fuel cost', () => {
    const r = fuelSurcharge({ currentPrice: 5.695, basePrice: 1.25, mpg: 6, loadedMiles: 500, linehaulPerMile: 2.5, method: 'per-mile', pct: 0 });
    expect(r.perLoadFormula).toBeCloseTo(370.4167, 3);
    expect(r.pctOfLinehaul).toBeCloseTo(29.6333, 3);
    expect(r.gallons).toBeCloseTo(83.333, 3);
    expect(r.fuelCostNow - r.fuelCostAtBase).toBeCloseTo(r.perLoadFormula, 9);
    expect(r.perLoadPercent).toBeNull();
    expect(r.billed).toBe(r.perLoadFormula);
  });
  it('percent method: pct x linehaul, gap vs formula', () => {
    const r = fuelSurcharge({ currentPrice: 5.695, basePrice: 1.25, mpg: 6, loadedMiles: 500, linehaulPerMile: 2.5, method: 'percent', pct: 25 });
    expect(r.perLoadPercent).toBeCloseTo(312.5, 9);
    expect(r.gapVsFormula).toBeCloseTo(312.5 - 370.4167, 3);
  });
  it('no linehaul: no percent view', () => {
    const r = fuelSurcharge({ currentPrice: 5, basePrice: 1.25, mpg: 6, loadedMiles: 100, linehaulPerMile: 0, method: 'per-mile', pct: 0 });
    expect(r.pctOfLinehaul).toBeNull();
  });
  it('schedule steps by $0.10 around the price', () => {
    const s = surchargeSchedule(5.695, 1.25, 6);
    expect(s).toHaveLength(13);
    expect(s[0].price).toBe(5.095);
    expect(s[6].price).toBe(5.695);
    expect(s[12].price).toBe(6.295);
    expect(s[7].perMile - s[6].perMile).toBeCloseTo(0.1 / 6, 9);
  });
  it('schedule drops non-positive prices', () => {
    expect(surchargeSchedule(0.3, 0, 6).every((x) => x.price > 0)).toBe(true);
  });
});

describe('fuel surcharge config', () => {
  it('defaults: $0.741 a mile, $370.42 on 500 miles', () => {
    const o = out(fscConfig);
    expect(o.hero.value).toBe('$0.741');
    expect(stat(o, 'Surcharge for this load')).toBe('$370.42');
    expect(stat(o, 'Same thing as a percent')).toBe('29.6%');
    expect(stat(o, 'Gallons for the trip')).toBe('84');
    expect(o.table?.rows).toHaveLength(13);
  });
  it('boundary: diesel at the base owes nothing', () => {
    const o = out(fscConfig, { current: '1.25' });
    expect(o.hero.value).toBe('$0.000');
    expect(o.notes?.[0]).toMatch(/at or below the base/);
  });
  it('boundary: percent method bills pct of linehaul and shows the gap', () => {
    const o = out(fscConfig, { method: 'percent', pct: '25' });
    expect(o.hero.value).toBe('$312.50');
    expect(stat(o, 'Schedule pays under the formula')).toBe('$57.92');
  });
  it('invalid: zero MPG, negative base, percent method without a percent or linehaul', () => {
    expect(errors(fscConfig, { mpg: '0' }).mpg).toMatch(/greater than 0/);
    expect(errors(fscConfig, { base: '-1' }).base).toMatch(/negative/);
    expect(errors(fscConfig, { method: 'percent' }).pct).toMatch(/percent/);
    expect(errors(fscConfig, { method: 'percent', pct: '20', linehaul: '' }).linehaul).toMatch(/linehaul/);
    expect(errors(fscConfig, { method: 'weekly' }).method).toMatch(/Pick/);
  });
});

/* ------------------------------------------------------------------ */

describe('freight rate math', () => {
  const base = {
    loadedMiles: 500,
    deadheadMiles: 75,
    ratePerMile: 2.5,
    flatRate: 0,
    fscPerMile: 0.74,
    extraStops: 1,
    stopPay: 75,
    detentionHours: 2,
    detentionRate: 50,
    reimbursements: 0,
    costPerMile: 2.06,
  };
  it('defaults: revenue, per-mile figures and profit', () => {
    const r = freightRate(base);
    expect(r.linehaul).toBe(1250);
    expect(r.fuelSurcharge).toBeCloseTo(370, 9);
    expect(r.accessorials).toBe(175);
    expect(r.earned).toBeCloseTo(1795, 9);
    expect(r.revenuePerLoadedMile).toBeCloseTo(3.59, 9);
    expect(r.revenuePerAllInMile).toBeCloseTo(3.121739, 5);
    expect(r.cost).toBeCloseTo(1184.5, 9);
    expect(r.profit).toBeCloseTo(610.5, 9);
    expect(r.marginPct).toBeCloseTo(34.01, 2);
    expect(r.breakEvenLinehaulPerMile).toBeCloseTo(1.279, 9);
  });
  it('flat rate replaces the per-mile rate', () => {
    const r = freightRate({ ...base, flatRate: 1500 });
    expect(r.linehaul).toBe(1500);
    expect(r.linehaulPerLoadedMile).toBe(3);
  });
  it('reimbursements hit the invoice, not profit', () => {
    const r = freightRate({ ...base, reimbursements: 200 });
    expect(r.invoiceTotal).toBeCloseTo(1995, 9);
    expect(r.profit).toBeCloseTo(610.5, 9);
  });
  it('boundary: no deadhead means all-in equals loaded', () => {
    const r = freightRate({ ...base, deadheadMiles: 0 });
    expect(r.revenuePerAllInMile).toBeCloseTo(r.revenuePerLoadedMile, 12);
    expect(r.deadheadPct).toBe(0);
  });
  it('refuses zero loaded miles', () => {
    expect(() => freightRate({ ...base, loadedMiles: 0 })).toThrow(RangeError);
  });
});

describe('freight rate config', () => {
  it('defaults: $610.50 profit, $3.12 all-in, $3.59 loaded', () => {
    const o = out(freightConfig);
    expect(o.hero.label).toBe('Profit on this load');
    expect(o.hero.value).toBe('$610.50');
    expect(stat(o, 'Revenue per all-in mile')).toBe('$3.12');
    expect(stat(o, 'Revenue per loaded mile')).toBe('$3.59');
    expect(stat(o, 'Break-even linehaul')).toBe('$1.28');
  });
  it('default fuel surcharge matches the fuel surcharge tool on the EIA price', () => {
    const f = freightConfig.fields.find((x) => x.id === 'fsc');
    expect(f && 'default' in f ? f.default : '').toBe('0.74');
  });
  it('boundary: flat rate only, losing load', () => {
    const o = out(freightConfig, { rate: '', flat: '900', fsc: '0', stops: '0', detHours: '0' });
    expect(o.hero.label).toBe('Loss on this load');
    expect(o.hero.value).toBe('-$284.50');
    expect(o.summary).toMatch(/Counter at \$2\.37/);
  });
  it('invalid: no rate at all, zero loaded miles, fractional stops, zero cost', () => {
    expect(errors(freightConfig, { rate: '', flat: '' }).rate).toMatch(/rate per loaded mile or a flat rate/);
    expect(errors(freightConfig, { loaded: '0' }).loaded).toMatch(/greater than 0/);
    expect(errors(freightConfig, { stops: '1.5' }).stops).toMatch(/whole number/);
    expect(errors(freightConfig, { cpm: '0' }).cpm).toMatch(/greater than 0/);
  });
});
