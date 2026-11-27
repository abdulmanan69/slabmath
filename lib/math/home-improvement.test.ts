import { describe, expect, it } from 'vitest';
import { runConfig } from '../validate';
import type { SimpleOutput } from '../../tools/types';
import roofingConfig from '../../tools/home-improvement/configs/roofing-calculator';
import deckConfig from '../../tools/home-improvement/configs/deck-calculator';
import fenceConfig from '../../tools/home-improvement/configs/fence-cost-calculator';
import sodCostConfig from '../../tools/home-improvement/configs/sod-cost-calculator';
import {
  costRange,
  countAlongRun,
  deck,
  fence,
  hipFactor,
  pitchFactor,
  roofing,
  sodCost,
  sumRanges,
  unitsForArea,
  type FenceInput,
} from './home-improvement';

function out(r: ReturnType<typeof runConfig>): SimpleOutput {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.output as SimpleOutput;
}
const stat = (o: SimpleOutput, label: string) => o.stats.find((s) => s.label === label)?.value;

/* ---------------- primitives ---------------- */

describe('pitchFactor', () => {
  it('6 in 12 is 1.118 and 12 in 12 is root 2', () => {
    expect(pitchFactor(6)).toBeCloseTo(1.118, 3);
    expect(pitchFactor(12)).toBeCloseTo(Math.SQRT2, 6);
  });
  it('flat is exactly 1, and run is respected', () => {
    expect(pitchFactor(0)).toBe(1);
    expect(pitchFactor(3, 4)).toBeCloseTo(1.25, 9);
  });
  it('hip factor at 6 in 12 is 1.5', () => {
    expect(hipFactor(6)).toBeCloseTo(1.5, 9);
    expect(hipFactor(0)).toBeCloseTo(Math.SQRT2, 9);
  });
});

describe('countAlongRun', () => {
  it('12 ft at 16 in: 9 bays, 10 joists with ends, 8 between', () => {
    expect(countAlongRun(12, 16, { includeEnds: true })).toBe(10);
    expect(countAlongRun(12, 16, { includeEnds: false })).toBe(8);
  });
  it('a partial bay adds a member', () => {
    expect(countAlongRun(16, 24, { includeEnds: true })).toBe(9); // 192/24 = 8 bays exactly
    expect(countAlongRun(17, 24, { includeEnds: true })).toBe(10); // 8.5 bays -> 9
  });
  it('zero or negative length needs nothing', () => {
    expect(countAlongRun(0, 16, { includeEnds: true })).toBe(0);
    expect(countAlongRun(-4, 16, { includeEnds: true })).toBe(0);
    expect(countAlongRun(1, 16, { includeEnds: false })).toBe(0);
  });
});

describe('unitsForArea and cost ranges', () => {
  it('rounds up after waste', () => {
    expect(unitsForArea(1000, 100, 10)).toBe(11);
    expect(unitsForArea(1000, 100, 0)).toBe(10); // exact, no float bump
    expect(unitsForArea(1001, 100, 0)).toBe(11);
  });
  it('returns 0 for no area', () => {
    expect(unitsForArea(0, 100, 10)).toBe(0);
  });
  it('costRange and sumRanges', () => {
    expect(costRange(10, 2, 3)).toEqual({ low: 20, high: 30 });
    expect(sumRanges({ low: 1, high: 2 }, { low: 10, high: 20 })).toEqual({ low: 11, high: 22 });
    expect(sumRanges()).toEqual({ low: 0, high: 0 });
  });
});

/* ---------------- roofing ---------------- */

const roofBase = {
  lengthFt: 40,
  widthFt: 30,
  pitch: 6,
  shape: 'gable' as const,
  wastePct: 10,
  bundlesPerSquare: 3,
  underlaymentSqFtPerRoll: 1000,
  starterLfPerBundle: 123,
  capLfPerBundle: 20,
};

describe('roofing', () => {
  it('40 x 30 gable at 6/12 with 10% waste: 1,342 sq ft, 45 bundles', () => {
    const r = roofing(roofBase);
    expect(r.area).toBeCloseTo(1341.64, 2);
    expect(r.squares).toBeCloseTo(13.42, 2);
    expect(r.bundles).toBe(45);
    expect(r.layers).toBe(1);
    expect(r.underlaymentRolls).toBe(2);
    expect(r.eavesFt).toBe(80);
    expect(r.rakesFt).toBeCloseTo(67.08, 2);
    expect(r.dripEdgePieces).toBe(15);
    expect(r.starterBundles).toBe(2);
    expect(r.capFt).toBe(40);
    expect(r.capBundles).toBe(2);
  });

  it('hip roof: eaves all around, hips and a short ridge, same area', () => {
    const r = roofing({ ...roofBase, shape: 'hip' });
    expect(r.area).toBeCloseTo(1341.64, 2);
    expect(r.eavesFt).toBe(140);
    expect(r.rakesFt).toBe(0);
    expect(r.ridgeFt).toBe(10);
    expect(r.hipsFt).toBeCloseTo(90, 6); // 4 x 15 ft run x 1.5
    expect(r.capFt).toBeCloseTo(100, 6);
  });

  it('hip roof treats width > length the same way', () => {
    const a = roofing({ ...roofBase, shape: 'hip' });
    const b = roofing({ ...roofBase, shape: 'hip', lengthFt: 30, widthFt: 40 });
    expect(b.ridgeFt).toBe(a.ridgeFt);
    expect(b.hipsFt).toBeCloseTo(a.hipsFt, 9);
  });

  it('boundary: 2/12 and 3/12 double the underlayment, 4/12 does not', () => {
    expect(roofing({ ...roofBase, pitch: 2 }).layers).toBe(2);
    expect(roofing({ ...roofBase, pitch: 3.99 }).layers).toBe(2);
    expect(roofing({ ...roofBase, pitch: 4 }).layers).toBe(1);
  });

  it('boundary: exactly 10 squares at 0% waste is 30 bundles, not 31', () => {
    const r = roofing({ ...roofBase, lengthFt: 50, widthFt: 20, pitch: 0.0000001, wastePct: 0 });
    expect(r.bundles).toBe(30);
  });

  it('config defaults compute and match', () => {
    const o = out(runConfig(roofingConfig));
    expect(o.hero.value).toBe('45');
    expect(stat(o, 'Underlayment')).toBe('2 rolls');
    expect(stat(o, 'Material cost')).toBeUndefined();
  });

  it('config adds material cost when prices are entered', () => {
    const o = out(runConfig(roofingConfig, { price: '40', rollPrice: '100' }));
    expect(stat(o, 'Material cost')).toBe('$2,000'); // 45 x 40 + 2 x 100
  });

  it('invalid: pitch under 2/12 is a cross-field error', () => {
    const r = runConfig(roofingConfig, { pitch: '1.5' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.pitch).toMatch(/2 in 12/);
  });

  it('invalid: zero length and text pitch are field errors', () => {
    const r = runConfig(roofingConfig, { length: '0', pitch: 'steep' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.length).toBeDefined();
      expect(r.errors.pitch).toBeDefined();
    }
  });
});

/* ---------------- deck ---------------- */

const deckBase = {
  lengthFt: 16,
  depthFt: 12,
  boardWidthIn: 5.5,
  gapIn: 0.1875,
  boardLengthFt: 16,
  joistSpacingIn: 16,
  attachment: 'ledger' as const,
  postSpacingFt: 8,
  fastener: 'screws' as const,
  wastePct: 10,
};

describe('deck', () => {
  it('16 x 12 ledger deck: 26 rows, 29 boards, 13 joists, 3 posts, 744 screws', () => {
    const r = deck(deckBase);
    expect(r.area).toBe(192);
    expect(r.rows).toBe(26);
    expect(r.boards).toBe(29);
    expect(r.joists).toBe(13);
    expect(r.beams).toBe(1);
    expect(r.posts).toBe(3);
    expect(r.fasteners).toBe(744);
  });

  it('freestanding doubles beams and posts; hidden clips are 1 per crossing', () => {
    const r = deck({ ...deckBase, attachment: 'freestanding', fastener: 'hidden' });
    expect(r.beams).toBe(2);
    expect(r.posts).toBe(6);
    expect(r.fasteners).toBe(372); // 26 x 13 x 1.1 = 371.8
  });

  it('boards longer than the deck: one row per board, two if it fits twice', () => {
    expect(deck({ ...deckBase, lengthFt: 10, depthFt: 10 }).boards).toBe(25); // 22 rows x 1.1
    expect(deck({ ...deckBase, lengthFt: 8 }).boards).toBe(15); // 26 rows / 2 per board x 1.1
  });

  it('boards shorter than the deck count by linear feet', () => {
    expect(deck({ ...deckBase, lengthFt: 20, depthFt: 14 }).boards).toBe(42); // 30 x 20 x 1.1 / 16
  });

  it('joist spacing changes the count', () => {
    expect(deck({ ...deckBase, joistSpacingIn: 12 }).joists).toBe(17);
    expect(deck({ ...deckBase, joistSpacingIn: 24 }).joists).toBe(9);
  });

  it('boundary: boards that tile the depth exactly do not add a row', () => {
    // 12 ft = 144 in of 6 in rows (5.5 board + 0.5 gap) = 24 rows exactly
    expect(deck({ ...deckBase, gapIn: 0.5 }).rows).toBe(24);
  });

  it('config defaults compute: composite cost range', () => {
    const o = out(runConfig(deckConfig));
    expect(o.hero.value).toBe('29');
    expect(stat(o, 'Decking cost')).toBe('$1,574–$2,554'); // 192 sq ft x $8.20-$13.30
  });

  it('config uses your board price when entered', () => {
    const o = out(runConfig(deckConfig, { boardPrice: '50' }));
    expect(stat(o, 'Decking cost')).toBe('$1,450');
  });

  it('composite at 24 in OC computes with a warning note', () => {
    const o = out(runConfig(deckConfig, { spacing: '24' }));
    expect(o.notes?.[0]).toMatch(/16 in on center/);
  });

  it('invalid: 5/4 wood at 24 in OC breaks IRC Table R507.7', () => {
    const r = runConfig(deckConfig, { material: 'pt54', spacing: '24' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.spacing).toMatch(/16 in on center/);
  });

  it('2x6 wood at 24 in OC is allowed', () => {
    expect(runConfig(deckConfig, { material: 'pt2x6', spacing: '24' }).ok).toBe(true);
  });

  it('invalid: negative gap is a field error', () => {
    const r = runConfig(deckConfig, { gap: '-0.1' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.gap).toBeDefined();
  });
});

/* ---------------- fence ---------------- */

const fenceBase: FenceInput = {
  runs: [
    { lengthFt: 40, gates: 1 },
    { lengthFt: 60, gates: 0 },
    { lengthFt: 40, gates: 0 },
  ],
  gateWidthFt: 4,
  layout: 'open',
  postSpacingFt: 8,
  style: 'pickets',
  railsPerBay: 3,
  picketWidthIn: 5.5,
  picketGapIn: 0,
  wastePct: 5,
  post: '4x4',
  holeDiameterIn: 10,
  holeDepthIn: 30,
};

function fenceOk(i: FenceInput) {
  const r = fence(i);
  if (!r.ok) throw new Error(r.error);
  return r;
}

describe('fence', () => {
  it('three runs, one gate: 20 posts, 18 bays, 54 rails, 312 pickets, 50 bags', () => {
    const r = fenceOk(fenceBase);
    expect(r.fencedFt).toBe(136);
    expect(r.bays).toBe(18);
    expect(r.posts).toBe(20);
    expect(r.rails).toBe(54);
    expect(r.pickets).toBe(312);
    expect(r.concreteBags50).toBe(50);
  });

  it('single straight 8 ft run is one bay and two posts', () => {
    const r = fenceOk({ ...fenceBase, runs: [{ lengthFt: 8, gates: 0 }] });
    expect(r.bays).toBe(1);
    expect(r.posts).toBe(2);
  });

  it('boundary: a run that is all gate needs just the two gate posts', () => {
    const r = fenceOk({ ...fenceBase, runs: [{ lengthFt: 4, gates: 1 }] });
    expect(r.bays).toBe(0);
    expect(r.posts).toBe(2);
    expect(r.pickets).toBe(0);
  });

  it('closed square loop shares every corner', () => {
    const side = { lengthFt: 32, gates: 0 };
    const r = fenceOk({ ...fenceBase, layout: 'closed', runs: [side, side, side, side] });
    expect(r.bays).toBe(16);
    expect(r.posts).toBe(16);
  });

  it('panels replace rails and pickets', () => {
    const r = fenceOk({ ...fenceBase, style: 'panels' });
    expect(r.panels).toBe(18);
    expect(r.rails).toBe(0);
    expect(r.pickets).toBe(0);
  });

  it('config defaults compute: material and installed ranges', () => {
    const o = out(runConfig(fenceConfig));
    // 20 x $15 + 50 x $7 + 54 x $6 + 312 x $2-$3
    expect(o.hero.value).toBe('$1,598–$1,910');
    // 136 ft x $31-$50 + 1 gate x $245-$568
    expect(stat(o, 'Pro installed, wood')).toBe('$4,461–$7,368');
  });

  it('invalid: gates wider than the run', () => {
    const r = runConfig(fenceConfig, { runs: [{ length: '6', gates: '2' }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.runs).toMatch(/shorter than its gates/);
  });

  it('invalid: closed loop with two runs', () => {
    const r = runConfig(fenceConfig, { layout: 'closed', runs: [{ length: '50', gates: '0' }, { length: '50', gates: '0' }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.layout).toMatch(/at least 3 runs/);
  });

  it('invalid: blank run length and fractional gates are row errors', () => {
    const r = runConfig(fenceConfig, { runs: [{ length: '', gates: '1.5' }] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors['runs.0.length']).toBeDefined();
      expect(r.errors['runs.0.gates']).toBeDefined();
    }
  });
});

/* ---------------- sod cost ---------------- */

describe('sodCost', () => {
  const base = {
    areaSqFt: 1000,
    wastePct: 5,
    palletSqFt: 450,
    grass: 'fescue' as const,
    buyBy: 'sqft' as const,
    quotePerSqFt: 0,
    deliveryFee: -1,
    labor: 'pro' as const,
    prep: 'none' as const,
  };

  it('1,000 sq ft of fescue, crew laid: $951 to $1,934', () => {
    const r = sodCost(base);
    expect(r.orderSqFt).toBe(1050);
    expect(r.pallets).toBe(3);
    expect(r.sod.low).toBeCloseTo(336, 6);
    expect(r.sod.high).toBeCloseTo(703.5, 6);
    expect(r.delivery).toEqual({ low: 65, high: 230 });
    expect(r.total.low).toBeCloseTo(951, 6);
    expect(r.total.high).toBeCloseTo(1933.5, 6);
    expect(r.perSqFt.low).toBeCloseTo(0.951, 6);
  });

  it('whole pallets bill the full pallet', () => {
    const r = sodCost({ ...base, buyBy: 'pallet' });
    expect(r.billedSqFt).toBe(1350);
  });

  it('DIY, pickup and your own quote collapse to one number', () => {
    const r = sodCost({ ...base, labor: 'diy', deliveryFee: 0, quotePerSqFt: 0.5 });
    expect(r.total).toEqual({ low: 525, high: 525 });
  });

  it('prep adds per lawn square foot', () => {
    const r = sodCost({ ...base, prep: 'both' });
    expect(r.prep.low).toBeCloseTo(1780, 6); // (0.90 + 0.88) x 1000
    expect(r.prep.high).toBeCloseTo(3840, 6); // (2.00 + 1.84) x 1000
  });

  it('boundary: area that fills pallets exactly does not add one', () => {
    const r = sodCost({ ...base, areaSqFt: 900, wastePct: 0 });
    expect(r.orderSqFt).toBe(900);
    expect(r.pallets).toBe(2);
  });

  it('config defaults compute and use the delivery range', () => {
    const o = out(runConfig(sodCostConfig));
    expect(o.hero.value).toBe('$951–$1,934');
    expect(stat(o, 'Delivery')).toBe('$65–$230');
    expect(o.notes?.[0]).toMatch(/\$65 to \$230/);
  });

  it('config takes a 0 delivery fee as pickup', () => {
    const o = out(runConfig(sodCostConfig, { delivery: '0' }));
    expect(stat(o, 'Delivery')).toBe('$0');
  });

  it('invalid: negative delivery and zero area are field errors', () => {
    const r = runConfig(sodCostConfig, { delivery: '-50', area: '0' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.delivery).toBeDefined();
      expect(r.errors.area).toBeDefined();
    }
  });
});
