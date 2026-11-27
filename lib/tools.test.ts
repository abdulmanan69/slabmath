import { describe, expect, it } from 'vitest';
import {
  concreteBags,
  concreteSteps,
  cubicYards,
  drywall,
  fencePostConcrete,
  gravel,
  mulch,
  paint,
  pavers,
  sod,
  tile,
} from './tools';

describe('concrete bags', () => {
  it('10x10 at 4 in, no waste', () => {
    const r = concreteBags(10, 10, 4, 0);
    expect(r.cuFt).toBeCloseTo(33.333, 3);
    expect(r.b80).toBe(56);
    expect(r.b60).toBe(75);
    expect(r.b50).toBe(89);
    expect(r.b40).toBe(112);
  });
});

describe('concrete steps', () => {
  it('3 steps, 7 in rise, 11 in run, 4 ft wide', () => {
    const r = concreteSteps({ steps: 3, riseIn: 7, runIn: 11, widthFt: 4, landingIn: 0, wastePct: 0 });
    // 11 x 7 x (1+2+3) = 462 sq in = 3.208 sq ft, x 4 ft = 12.83 cu ft
    expect(r.cuFtRaw).toBeCloseTo(12.833, 3);
    expect(r.b80).toBe(22);
    expect(r.totalRiseIn).toBe(21);
  });
  it('adds a landing', () => {
    const a = concreteSteps({ steps: 3, riseIn: 7, runIn: 11, widthFt: 4, landingIn: 0, wastePct: 0 });
    const b = concreteSteps({ steps: 3, riseIn: 7, runIn: 11, widthFt: 4, landingIn: 36, wastePct: 0 });
    // 36 x 21 = 756 sq in = 5.25 sq ft x 4 = 21 cu ft more
    expect(b.cuFtRaw - a.cuFtRaw).toBeCloseTo(21, 6);
  });
});

describe('fence posts', () => {
  it('10 posts, 10 in hole, 30 in deep, 6 in gravel, 4x4', () => {
    const r = fencePostConcrete({ posts: 10, holeDiameterIn: 10, holeDepthIn: 30, gravelIn: 6, post: '4x4' });
    expect(r.concreteDepthIn).toBe(24);
    expect(r.perHoleCuFt).toBeCloseTo(0.9207, 3);
    expect(r.fastSet50).toBe(25);
    expect(r.b80).toBe(16);
  });
  it('gravel deeper than hole means no concrete, not negative', () => {
    const r = fencePostConcrete({ posts: 1, holeDiameterIn: 10, holeDepthIn: 4, gravelIn: 6, post: '4x4' });
    expect(r.totalCuFt).toBe(0);
    expect(r.fastSet50).toBe(0);
  });
});

describe('gravel', () => {
  it('10x10 at 4 in, 1.4 t/yd, no extra', () => {
    const r = gravel({ lengthFt: 10, widthFt: 10, depthIn: 4, tonsPerYd: 1.4, extraPct: 0 });
    expect(r.cuYd).toBeCloseTo(1.2346, 3);
    expect(r.cuYdOrder).toBe(1.25);
    expect(r.tons).toBeCloseTo(1.728, 3);
    expect(r.tonsOrder).toBe(2);
  });
});

describe('mulch', () => {
  it('20x10 at 3 in', () => {
    const r = mulch({ lengthFt: 20, widthFt: 10, depthIn: 3 });
    expect(r.cuFt).toBe(50);
    expect(r.cuYdOrder).toBe(2);
    expect(r.bags2).toBe(25);
    expect(r.bags3).toBe(17);
  });
});

describe('sod', () => {
  it('30x20 with 5% waste, 450 sq ft pallets', () => {
    const r = sod({ lengthFt: 30, widthFt: 20, wastePct: 5, palletSqFt: 450 });
    expect(r.sqFt).toBe(630);
    expect(r.pallets).toBe(2);
    expect(r.slabs).toBe(237); // 630 / 2.667 = 236.25
  });
});

describe('pavers', () => {
  it('10x12 patio of 4x8 pavers, 10% waste', () => {
    const r = pavers({ lengthFt: 10, widthFt: 12, paverLengthIn: 8, paverWidthIn: 4, wastePct: 10, baseIn: 4, sandIn: 1 });
    expect(r.perSqFt).toBeCloseTo(4.5, 6);
    expect(r.count).toBe(594); // 132 sq ft x 4.5
    expect(r.baseYdOrder).toBe(1.5);
    expect(r.sandYdOrder).toBe(0.5);
  });
});

describe('paint', () => {
  it('12x12 room, 8 ft walls, 1 door, 2 windows, 2 coats, 350 sq ft/gal', () => {
    const r = paint({
      lengthFt: 12,
      widthFt: 12,
      heightFt: 8,
      doors: 1,
      windows: 2,
      coats: 2,
      coverageSqFtPerGal: 350,
      ceiling: false,
    });
    expect(r.wallArea).toBe(384 - 21 - 30);
    expect(r.gallonsExact).toBeCloseTo(1.903, 3);
    expect(r.gallons).toBe(2);
  });
  it('openings bigger than walls clamp to 0', () => {
    const r = paint({ lengthFt: 1, widthFt: 1, heightFt: 1, doors: 5, windows: 0, coats: 2, coverageSqFtPerGal: 350, ceiling: false });
    expect(r.wallArea).toBe(0);
    expect(r.gallons).toBe(0);
  });
});

describe('tile', () => {
  it('10x10 floor, 12x12 tile, 10% waste, 10 sq ft boxes', () => {
    const r = tile({ lengthFt: 10, widthFt: 10, tileLengthIn: 12, tileWidthIn: 12, wastePct: 10, sqFtPerBox: 10 });
    expect(r.tiles).toBe(110);
    expect(r.boxes).toBe(11);
  });
});

describe('drywall', () => {
  it('12x12 room, 8 ft, with ceiling, 4x8 sheets, 10% waste', () => {
    const r = drywall({ lengthFt: 12, widthFt: 12, heightFt: 8, ceiling: true, sheetSqFt: 32, wastePct: 10 });
    expect(r.area).toBe(384 + 144);
    expect(r.sheets).toBe(19); // 580.8 / 32 = 18.15
  });
});

describe('cubic yards', () => {
  it('27 cu ft = 1 yd', () => {
    expect(cubicYards(3, 3, 36).cuYd).toBe(1);
    expect(cubicYards(3, 3, 36).cuYdOrder).toBe(1);
  });
});
