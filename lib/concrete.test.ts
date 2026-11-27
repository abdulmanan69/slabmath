import { describe, expect, it } from 'vitest';
import {
  applyWaste,
  bagsNeeded,
  bagsPerYard,
  calculateSlab,
  ceilTo,
  circleArea,
  cuFtToCuYd,
  footingArea,
  parseNumber,
  pickRoute,
  rebarCircleFt,
  rebarRectangleFt,
  rebarSticks,
  subBaseCuYd,
  toFeet,
  volumeCuFt,
  type SlabInput,
} from './concrete';

const base: Omit<SlabInput, 'shape'> = {
  wastePct: 0,
  bagSize: 80,
  readyMixPricePerYd: 165,
  bagPrice: 6.5,
  rebarSpacingIn: 0,
};

const rect = (L: number, W: number, T: number, extra: Partial<SlabInput> = {}): SlabInput => ({
  ...base,
  shape: 'rectangle',
  lengthFt: L,
  widthFt: W,
  thicknessIn: T,
  ...extra,
});

function ok(input: SlabInput) {
  const out = calculateSlab(input);
  if (!out.ok) throw new Error(`expected ok, got ${JSON.stringify(out.errors)}`);
  return out.result;
}

describe('unit conversion', () => {
  it('converts feet + inches to decimal feet', () => {
    expect(toFeet(10, 6)).toBe(10.5);
    expect(toFeet(0, 18)).toBe(1.5);
  });
});

describe('10x10 slab at 4 in', () => {
  // The spec lists "10x10x4 slab = 1.48 yd". That figure is wrong for 10x10:
  // 10 x 10 x (4/12) = 33.33 cu ft / 27 = 1.23 yd. 1.48 yd is a 10x12x4 slab.
  // Both are asserted here. See DECISIONS.md #1.
  it('is 1.23 cubic yards before waste', () => {
    const r = ok(rect(10, 10, 4));
    expect(r.volumeCuFt).toBeCloseTo(33.333, 3);
    expect(r.cubicYardsExact).toBeCloseTo(1.23, 2);
    expect(r.cubicYardsOrder).toBe(1.25);
  });

  it('10x12 at 4 in is the 1.48 yd figure', () => {
    const r = ok(rect(10, 12, 4));
    expect(r.cubicYardsExact).toBeCloseTo(1.48, 2);
    expect(r.cubicYardsOrder).toBe(1.5);
  });

  it('at the 5% default waste, orders 1.50 yd and 59 x 80 lb bags', () => {
    const r = ok(rect(10, 10, 4, { wastePct: 5 }));
    expect(r.volumeWithWasteCuFt).toBeCloseTo(35, 6);
    expect(r.cubicYardsExact).toBeCloseTo(1.296, 3);
    expect(r.cubicYardsOrder).toBe(1.5);
    expect(r.bags).toBe(59);
    expect(r.weightLb).toBe(5250);
  });
});

describe('bags', () => {
  it('1 cu ft of 80 lb bags = 2 bags', () => {
    expect(bagsNeeded(1, 80)).toBe(2);
  });

  it('uses published yields for 60 and 50 lb bags', () => {
    expect(bagsNeeded(0.45, 60)).toBe(1);
    expect(bagsNeeded(0.46, 60)).toBe(2);
    expect(bagsNeeded(0.75, 50)).toBe(2);
  });

  it('does not add a bag for float noise on exact multiples', () => {
    expect(bagsNeeded(1.2, 80)).toBe(2);
    expect(bagsNeeded(1.8, 80)).toBe(3);
    expect(bagsNeeded(0.9, 60)).toBe(2);
  });

  it('bags per cubic yard: 45 / 60 / 72', () => {
    expect(bagsPerYard(80)).toBe(45);
    expect(bagsPerYard(60)).toBe(60);
    expect(bagsPerYard(50)).toBe(72);
  });
});

describe('waste factor', () => {
  it('15% waste multiplies volume by 1.15', () => {
    expect(applyWaste(100, 15)).toBeCloseTo(115, 10);
    const r = ok(rect(10, 10, 4, { wastePct: 15 }));
    expect(r.volumeWithWasteCuFt).toBeCloseTo(38.333, 3);
    expect(r.cubicYardsExact).toBeCloseTo(1.42, 2);
    expect(r.cubicYardsOrder).toBe(1.5);
    expect(r.bags).toBe(64);
  });

  it('0% waste leaves volume alone', () => {
    expect(applyWaste(33.3, 0)).toBe(33.3);
  });
});

describe('areas', () => {
  it('circle area = pi x r^2', () => {
    expect(circleArea(10)).toBeCloseTo(78.54, 2);
    expect(circleArea(toFeet(10, 6))).toBeCloseTo(86.59, 2);
  });

  it('circle slab volume', () => {
    const r = ok({ ...base, shape: 'circle', diameterFt: 10, thicknessIn: 4 });
    expect(r.volumeCuFt).toBeCloseTo(26.18, 2);
  });

  it('footing area = length x width/12', () => {
    expect(footingArea(20, 12)).toBe(20);
    const r = ok({ ...base, shape: 'footing', footingLengthFt: 20, trenchWidthIn: 12, depthIn: 12 });
    expect(r.volumeCuFt).toBe(20);
    expect(r.cubicYardsOrder).toBe(0.75);
  });

  it('volume = area x thickness/12', () => {
    expect(volumeCuFt(100, 6)).toBe(50);
    expect(cuFtToCuYd(27)).toBe(1);
  });
});

describe('rejects bad input', () => {
  it('zero length', () => {
    const out = calculateSlab(rect(0, 10, 4));
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.errors.length).toMatch(/greater than 0/);
  });

  it('negative width', () => {
    const out = calculateSlab(rect(10, -5, 4));
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.errors.width).toMatch(/negative/);
  });

  it('negative inches even when feet are positive', () => {
    const out = calculateSlab(rect(10, 10, 4, { lengthIn: -3 }));
    expect(out.ok).toBe(false);
  });

  it('zero and negative thickness', () => {
    expect(calculateSlab(rect(10, 10, 0)).ok).toBe(false);
    expect(calculateSlab(rect(10, 10, -4)).ok).toBe(false);
  });

  it('zero diameter', () => {
    expect(calculateSlab({ ...base, shape: 'circle', diameterFt: 0, thicknessIn: 4 }).ok).toBe(false);
  });

  it('zero footing depth', () => {
    expect(
      calculateSlab({ ...base, shape: 'footing', footingLengthFt: 20, trenchWidthIn: 12, depthIn: 0 }).ok,
    ).toBe(false);
  });

  it('NaN (empty or garbage field)', () => {
    expect(calculateSlab(rect(Number.NaN, 10, 4)).ok).toBe(false);
    expect(calculateSlab(rect(10, 10, 4, { bagPrice: Number.NaN })).ok).toBe(false);
  });

  it('caps at 5000 cubic yards', () => {
    const out = calculateSlab(rect(300, 300, 24));
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.errors.volume).toMatch(/5,000/);
  });

  it('allows inches-only dimensions', () => {
    const r = ok(rect(0, 10, 4, { lengthIn: 18 }));
    expect(r.areaSqFt).toBe(15);
  });
});

describe('rounding never goes down', () => {
  it('ceilTo rounds up to 0.25 and leaves exact steps alone', () => {
    expect(ceilTo(1.2963, 0.25)).toBe(1.5);
    expect(ceilTo(1.25, 0.25)).toBe(1.25);
    expect(ceilTo(27 / 27, 0.25)).toBe(1);
    expect(ceilTo(0.01, 0.25)).toBe(0.25);
  });

  it('order yards >= exact yards and bags cover the volume, across many sizes', () => {
    for (let L = 1; L <= 60; L += 3.7) {
      for (let W = 1; W <= 40; W += 2.9) {
        for (const T of [3.5, 4, 5, 6, 8]) {
          for (const waste of [0, 5, 10, 15]) {
            const r = ok(rect(L, W, T, { wastePct: waste }));
            expect(r.cubicYardsOrder).toBeGreaterThanOrEqual(r.cubicYardsExact);
            expect(r.cubicYardsOrder - r.cubicYardsExact).toBeLessThan(0.25 + 1e-9);
            expect(r.bags * 0.6).toBeGreaterThanOrEqual(r.volumeWithWasteCuFt - 1e-9);
            expect(r.weightLb).toBeGreaterThanOrEqual(r.volumeWithWasteCuFt * 150 - 1e-9);
            expect(r.subBaseCuYdOrder).toBeGreaterThanOrEqual(r.subBaseCuYdExact);
          }
        }
      }
    }
  });
});

describe('rebar', () => {
  it('10x10 at 18 in = 8 bars each way, 160 ft, 16 sticks', () => {
    expect(rebarRectangleFt(10, 10, 18)).toBe(160);
    expect(rebarSticks(160)).toBe(16);
  });

  it('none = 0', () => {
    expect(rebarRectangleFt(10, 10, 0)).toBe(0);
    expect(rebarCircleFt(10, 0)).toBe(0);
    expect(rebarSticks(0)).toBe(0);
  });

  it('rounds sticks up', () => {
    expect(rebarSticks(161)).toBe(17);
  });

  it('circle grid responds to spacing and stays under the full square', () => {
    const at12 = rebarCircleFt(10, 12);
    const at24 = rebarCircleFt(10, 24);
    expect(at12).toBeGreaterThan(at24);
    expect(at12).toBeLessThan(rebarRectangleFt(10, 10, 12));
    // Centerline bar alone is one diameter each way.
    expect(rebarCircleFt(10, 24)).toBeGreaterThan(20);
  });

  it('footing uses continuous bars', () => {
    const r = ok({ ...base, shape: 'footing', footingLengthFt: 20, trenchWidthIn: 12, depthIn: 12, footingBars: 2 });
    expect(r.rebarLinearFt).toBe(40);
    expect(r.rebarSticks).toBe(4);
  });
});

describe('sub-base and cost', () => {
  it('sub-base = area x 0.333 / 27', () => {
    expect(subBaseCuYd(100)).toBeCloseTo(1.2333, 4);
    const r = ok(rect(10, 10, 4));
    expect(r.subBaseCuYdOrder).toBe(1.25);
  });

  it('ready-mix cost uses the ordered yards, bag cost uses bag count', () => {
    const r = ok(rect(10, 10, 4, { wastePct: 5 }));
    expect(r.readyMixCost).toBe(247.5); // 1.50 x $165
    expect(r.bagCost).toBe(383.5); // 59 x $6.50
  });
});

describe('route', () => {
  it('under 1 yd defaults to bags', () => {
    expect(pickRoute(0.62)).toEqual({ route: 'bags', note: 'small-pour' });
  });
  it('1 to 2 yd is ready-mix with a short-load warning', () => {
    expect(pickRoute(1)).toEqual({ route: 'ready-mix', note: 'short-load' });
    expect(pickRoute(1.3)).toEqual({ route: 'ready-mix', note: 'short-load' });
  });
  it('over 2 yd is ready-mix', () => {
    expect(pickRoute(3)).toEqual({ route: 'ready-mix', note: 'full-load' });
  });
  it('spare bags only on the ready-mix route', () => {
    expect(ok(rect(4, 4, 4)).spareBags).toBe(0);
    expect(ok(rect(20, 20, 4)).spareBags).toBe(2);
  });
});

describe('parseNumber', () => {
  it('handles commas, blanks and garbage', () => {
    expect(parseNumber('1,250.5')).toBe(1250.5);
    expect(parseNumber('.5')).toBe(0.5);
    expect(parseNumber('', 0)).toBe(0);
    expect(parseNumber('')).toBeNaN();
    expect(parseNumber('5abc')).toBeNaN();
    expect(parseNumber('1e3')).toBeNaN();
  });
});
