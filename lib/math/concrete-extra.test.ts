import { describe, expect, it } from 'vitest';
import { runConfig } from '../validate';
import { rebarRectangleFt } from '../concrete';
import {
  formTubes,
  lapsPerRun,
  materialVolume,
  readyMixCost,
  rebarGrid,
  REBAR_SIZES,
  shortLoadCharge,
  type ReadyMixCostInput,
} from './concrete-extra';
import costConfig from '../../tools/home-improvement/configs/concrete-cost-per-yard';
import yardConfig from '../../tools/home-improvement/configs/cubic-yard-calculator';
import rebarConfig from '../../tools/home-improvement/configs/rebar-calculator';
import tubeConfig from '../../tools/home-improvement/configs/sonotube-calculator';

type Out = { hero: { value: string }; stats: { label: string; value: string }[]; summary: string; table?: { rows: string[][] } };

function okOut(config: Parameters<typeof runConfig>[0], overrides: Record<string, string> = {}): Out {
  const r = runConfig(config, overrides);
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.output as Out;
}

/* Ready-mix cost ---------------------------------------------------- */

const costBase: ReadyMixCostInput = {
  yardsNeeded: 4,
  pricePerYd: 135,
  shortLoadMinYd: 10,
  shortLoadFee: 43,
  shortLoadMode: 'per-yard',
  truckFee: 60,
  truckCapacityYd: 10,
  pumpFee: 0,
  bagPrice80: 6.5,
};

describe('readyMixCost', () => {
  it('defaults: 4 yd at $135 with a $43/yd short load and $60 truck = $772', () => {
    const r = readyMixCost(costBase);
    expect(r.yardsOrdered).toBe(4);
    expect(r.concrete).toBe(540);
    expect(r.shortLoad).toBe(172);
    expect(r.trucks).toBe(1);
    expect(r.delivery).toBe(60);
    expect(r.total).toBe(772);
    expect(r.perYard).toBe(193);
    // 108 cu ft / 0.6 = 180 bags at $6.50
    expect(r.bags80).toBe(180);
    expect(r.bagCost).toBe(1170);
    expect(r.readyMixSaves).toBe(398);
  });

  it('rounds the order up to the quarter yard', () => {
    expect(readyMixCost({ ...costBase, yardsNeeded: 1.3 }).yardsOrdered).toBe(1.5);
    expect(readyMixCost({ ...costBase, yardsNeeded: 2 }).yardsOrdered).toBe(2);
  });

  it('boundary: exactly at the minimum pays no short-load fee', () => {
    const r = readyMixCost({ ...costBase, yardsNeeded: 10 });
    expect(r.isShortLoad).toBe(false);
    expect(r.shortLoad).toBe(0);
    expect(r.trucks).toBe(1);
    expect(r.total).toBe(1410);
  });

  it('boundary: one quarter yard past a truck adds a second truck', () => {
    const r = readyMixCost({ ...costBase, yardsNeeded: 10.1 });
    expect(r.yardsOrdered).toBe(10.25);
    expect(r.trucks).toBe(2);
    expect(r.delivery).toBe(120);
  });

  it('short-load modes', () => {
    expect(shortLoadCharge(4, 10, 43, 'per-yard')).toBe(172);
    expect(shortLoadCharge(4, 10, 43, 'per-short-yard')).toBe(258);
    expect(shortLoadCharge(4, 10, 150, 'flat')).toBe(150);
    expect(shortLoadCharge(4, 0, 150, 'flat')).toBe(0);
  });

  it('adds the pump fee to the total', () => {
    expect(readyMixCost({ ...costBase, pumpFee: 600 }).total).toBe(1372);
  });
});

describe('concrete-cost-per-yard config', () => {
  it('defaults compute: $772 delivered, table through 12 yards', () => {
    const o = okOut(costConfig);
    expect(o.hero.value).toBe('$772');
    expect(o.table?.rows.length).toBe(12);
    expect(o.summary).toContain('$193.00 a yard');
  });

  it('bags win on a tiny pour', () => {
    const o = okOut(costConfig, { yards: '0.25' });
    expect(o.summary).toContain('Bags win');
  });

  it('invalid: blank, negative and absurd inputs', () => {
    const blank = runConfig(costConfig, { yards: '' });
    expect(blank.ok).toBe(false);
    if (!blank.ok) expect(blank.errors.yards).toBeDefined();
    const neg = runConfig(costConfig, { price: '-5' });
    expect(neg.ok).toBe(false);
    if (!neg.ok) expect(neg.errors.price).toMatch(/negative/);
    const zeroTruck = runConfig(costConfig, { truckCap: '0' });
    expect(zeroTruck.ok).toBe(false);
    const huge = runConfig(costConfig, { yards: '6000' });
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.errors.yards).toMatch(/5,000/);
  });
});

/* Cubic yards ------------------------------------------------------- */

describe('materialVolume', () => {
  it('defaults: 12 x 10 ft at 4 in with 5% = 42 cu ft, order 1.75 yd, 2.5 tons', () => {
    const r = materialVolume({ shape: 'rectangle', lengthFt: 12, widthFt: 10, depthFt: 4 / 12, extraPct: 5, tonsPerYd: 1.4 });
    expect(r.area).toBe(120);
    expect(r.cuFt).toBeCloseTo(42, 9);
    expect(r.cuYd).toBeCloseTo(1.556, 3);
    expect(r.cuYdOrder).toBe(1.75);
    expect(r.tons).toBeCloseTo(2.178, 3);
    expect(r.tonsOrder).toBe(2.5);
    expect(r.bags2).toBe(21);
  });

  it('circle uses length as the diameter and ignores width', () => {
    const r = materialVolume({ shape: 'circle', lengthFt: 10, widthFt: 999, depthFt: 0.25, extraPct: 0, tonsPerYd: 1 });
    expect(r.area).toBeCloseTo(78.54, 2);
    expect(r.cuFt).toBeCloseTo(19.635, 3);
  });

  it('boundary: exactly 1 cubic yard orders 1.00, not 1.25', () => {
    const r = materialVolume({ shape: 'rectangle', lengthFt: 9, widthFt: 9, depthFt: 1 / 3, extraPct: 0, tonsPerYd: 1.4 });
    expect(r.cuYd).toBeCloseTo(1, 9);
    expect(r.cuYdOrder).toBe(1);
    expect(r.tonsOrder).toBe(1.5);
  });
});

describe('cubic-yard-calculator config', () => {
  it('defaults compute', () => {
    expect(okOut(yardConfig).hero.value).toBe('1.75');
  });

  it('depth in feet: 10 x 10 x 2.7 ft = 10 yd', () => {
    const o = okOut(yardConfig, { length: '10', width: '10', depth: '2.7', depthUnit: 'ft', extra: '0' });
    expect(o.hero.value).toBe('10.00');
  });

  it('invalid: zero depth, bad density, unknown shape', () => {
    const z = runConfig(yardConfig, { depth: '0' });
    expect(z.ok).toBe(false);
    if (!z.ok) expect(z.errors.depth).toBeDefined();
    const d = runConfig(yardConfig, { density: 'abc' });
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.errors.density).toBeDefined();
    const s = runConfig(yardConfig, { shape: 'triangle' });
    expect(s.ok).toBe(false);
    const huge = runConfig(yardConfig, { length: '1000', width: '1000', depth: '200', depthUnit: 'ft' });
    expect(huge.ok).toBe(false);
  });
});

/* Rebar ------------------------------------------------------------- */

describe('rebar sizes (ASTM A615 nominal)', () => {
  it('weights and diameters match the standard table', () => {
    expect(REBAR_SIZES['3']).toMatchObject({ diaIn: 0.375, lbPerFt: 0.376 });
    expect(REBAR_SIZES['4']).toMatchObject({ diaIn: 0.5, lbPerFt: 0.668 });
    expect(REBAR_SIZES['5']).toMatchObject({ diaIn: 0.625, lbPerFt: 1.043 });
  });
});

describe('lapsPerRun', () => {
  it('no lap when the run fits one stick', () => {
    expect(lapsPerRun(10, 10, 1.667)).toBe(0);
    expect(lapsPerRun(8, 10, 1.667)).toBe(0);
  });
  it('one lap just past a stick, two at 20 ft with a 20 in lap', () => {
    expect(lapsPerRun(10.5, 10, 20 / 12)).toBe(1);
    expect(lapsPerRun(20, 10, 20 / 12)).toBe(2);
    // boundary: 2 sticks with one 20 in lap reach exactly 18.33 ft
    expect(lapsPerRun(20 - 20 / 12, 10, 20 / 12)).toBe(1);
  });
});

describe('rebarGrid', () => {
  it('defaults: 20 x 12 ft, 18 in, #4, 40 db = 415 ft, 42 sticks', () => {
    const r = rebarGrid({ lengthFt: 20, widthFt: 12, spacingIn: 18, size: '4', lapDiameters: 40 });
    if (!r.ok) throw new Error(r.error);
    expect(r.barsAcrossLength).toBe(15);
    expect(r.barsAcrossWidth).toBe(9);
    expect(r.gridFt).toBe(360);
    expect(r.gridFt).toBe(rebarRectangleFt(20, 12, 18));
    expect(r.lapIn).toBe(20);
    expect(r.splices).toBe(33);
    expect(r.lapFtTotal).toBeCloseTo(55, 9);
    expect(r.totalFt).toBeCloseTo(415, 9);
    expect(r.sticks).toBe(42);
    expect(r.weightLb).toBeCloseTo(277.22, 2);
    expect(r.intersections).toBe(135);
  });

  it('boundary: a 10 x 10 grid needs no laps', () => {
    const r = rebarGrid({ lengthFt: 10, widthFt: 10, spacingIn: 24, size: '3', lapDiameters: 40 });
    if (!r.ok) throw new Error(r.error);
    expect(r.splices).toBe(0);
    expect(r.totalFt).toBe(rebarRectangleFt(10, 10, 24));
    expect(r.sticks).toBe(12);
  });

  it('invalid: a lap as long as the stick', () => {
    // #5 at 192 db = 120 in = 10 ft
    const r = rebarGrid({ lengthFt: 30, widthFt: 30, spacingIn: 12, size: '5', lapDiameters: 192 });
    expect(r.ok).toBe(false);
  });
});

describe('rebar-calculator config', () => {
  it('defaults compute', () => {
    expect(okOut(rebarConfig).hero.value).toBe('42');
  });
  it('invalid: zero length, lap over the field max, unknown size', () => {
    const z = runConfig(rebarConfig, { length: '0' });
    expect(z.ok).toBe(false);
    if (!z.ok) expect(z.errors.length).toBeDefined();
    const lap = runConfig(rebarConfig, { lap: '150' });
    expect(lap.ok).toBe(false);
    if (!lap.ok) expect(lap.errors.lap).toBeDefined();
    const size = runConfig(rebarConfig, { size: '8' });
    expect(size.ok).toBe(false);
  });
});

/* Form tubes -------------------------------------------------------- */

describe('formTubes', () => {
  it('defaults: four 10 in tubes, 48 in tall, 5% waste', () => {
    const r = formTubes({ diameterIn: 10, heightIn: 48, count: 4, wastePct: 5 });
    expect(r.perTubeCuFt).toBeCloseTo(2.182, 3);
    expect(r.cuFt).toBeCloseTo(9.163, 3);
    expect(r.b80).toBe(16);
    expect(r.b60).toBe(21);
    expect(r.b50).toBe(25);
    expect(r.cuYdOrder).toBe(0.5);
    expect(r.bagWeightLb).toBe(1280);
  });

  it('matches the tube maker chart for 80 lb bags, 4 ft of tube, no waste', () => {
    // Sonoco Builder's Tube chart: 8 in = 3, 10 in = 4, 12 in = 6, 16 in = 10 bags.
    const bags = (d: number) => formTubes({ diameterIn: d, heightIn: 48, count: 1, wastePct: 0 }).b80;
    expect([bags(8), bags(10), bags(12), bags(16)]).toEqual([3, 4, 6, 10]);
  });

  it('boundary: exactly one bag of volume is one bag, not two', () => {
    // 0.6 cu ft: a 12 in tube is 0.7854 sq ft, so 0.6 / 0.7854 ft tall
    const h = (0.6 / (Math.PI * 0.25)) * 12;
    expect(formTubes({ diameterIn: 12, heightIn: h, count: 1, wastePct: 0 }).b80).toBe(1);
  });
});

describe('sonotube-calculator config', () => {
  it('defaults compute', () => {
    const o = okOut(tubeConfig);
    expect(o.hero.value).toBe('16');
    expect(o.summary).toContain('1,280 lb');
  });
  it('over a yard suggests ready-mix', () => {
    expect(okOut(tubeConfig, { dia: '16', count: '12' }).summary).toMatch(/ready-mix/);
  });
  it('invalid: fractional tube count, zero diameter, giant tube', () => {
    const c = runConfig(tubeConfig, { count: '2.5' });
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.errors.count).toMatch(/whole number/);
    const d = runConfig(tubeConfig, { dia: '0' });
    expect(d.ok).toBe(false);
    const big = runConfig(tubeConfig, { dia: '100' });
    expect(big.ok).toBe(false);
  });
});
