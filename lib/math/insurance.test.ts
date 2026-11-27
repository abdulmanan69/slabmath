import { describe, expect, it } from 'vitest';
import { runConfig } from '../validate';
import type { SimpleOutput } from '../../tools/types';
import hsaFsaConfig from '../../tools/insurance/configs/hsa-vs-fsa-calculator';
import hdhpConfig from '../../tools/insurance/configs/hdhp-calculator';
import hsaContribConfig from '../../tools/insurance/configs/hsa-contribution-calculator';
import termLifeConfig from '../../tools/insurance/configs/term-life-insurance-calculator';
import umbrellaConfig from '../../tools/insurance/configs/umbrella-insurance-calculator';
import { HSA_CATCH_UP_2026, HSA_LIMIT_2026, HDHP_2026 } from '../data/insurance-2026-hsa';
import { FSA_LIMITS_2026 } from '../data/insurance-2026-fsa';
import {
  crossovers,
  hsaAnnualLimit,
  hsaLimit,
  hsaRoom,
  hsaVsFsa,
  oopCapPoint,
  outOfPocket,
  planCost,
  pvIncome,
  spendingLevels,
  termLife,
  umbrella,
  type HsaFsaInput,
  type PlanInput,
} from './insurance';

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
const stat = (o: SimpleOutput, label: string) => o.stats.find((s) => s.label === label)?.value;

/* ------------------------------------------------------------------ */
/* 2026 figures                                                        */
/* ------------------------------------------------------------------ */

describe('2026 figures', () => {
  it('match Rev. Proc. 2025-19 and Rev. Proc. 2025-32', () => {
    expect(HSA_LIMIT_2026.value).toEqual({ self: 4400, family: 8750 });
    expect(HSA_CATCH_UP_2026.value).toBe(1000);
    expect(HDHP_2026.value).toEqual({ minDeductibleSelf: 1700, minDeductibleFamily: 3400, maxOopSelf: 8500, maxOopFamily: 17000 });
    expect(FSA_LIMITS_2026.value).toEqual({ salaryReduction: 3400, maxCarryover: 680 });
  });
});

/* ------------------------------------------------------------------ */
/* HSA limits                                                          */
/* ------------------------------------------------------------------ */

const fullYear = { coverage: 'self' as const, age55: false, monthsEligible: 12, lastMonthRule: false, sharePct: 100 };

describe('hsaLimit', () => {
  it('full year: self-only, family and the 55+ catch-up', () => {
    expect(hsaAnnualLimit('self', false)).toBe(4400);
    expect(hsaAnnualLimit('family', false)).toBe(8750);
    expect(hsaAnnualLimit('family', true)).toBe(9750);
    expect(hsaLimit(fullYear).limit).toBe(4400);
  });

  it('prorates base and catch-up by months eligible', () => {
    expect(hsaLimit({ ...fullYear, monthsEligible: 7 }).limit).toBe(2566.67);
    expect(hsaLimit({ ...fullYear, monthsEligible: 7, age55: true }).limit).toBe(3150);
  });

  it('last-month rule gives the full-year limit and flags the testing period', () => {
    const r = hsaLimit({ ...fullYear, monthsEligible: 7, lastMonthRule: true });
    expect(r.limit).toBe(4400);
    expect(r.usedLastMonthRule).toBe(true);
    // Boundary: eligible all 12 months, the rule changes nothing and isn't flagged.
    expect(hsaLimit({ ...fullYear, lastMonthRule: true }).usedLastMonthRule).toBe(false);
  });

  it('splits the family base between spouses but not the catch-up', () => {
    const r = hsaLimit({ ...fullYear, coverage: 'family', sharePct: 50, age55: true });
    expect(r.baseAnnual).toBe(4375);
    expect(r.limit).toBe(5375);
    // Share is ignored for self-only coverage.
    expect(hsaLimit({ ...fullYear, sharePct: 50 }).limit).toBe(4400);
  });

  it('room and excess', () => {
    expect(hsaRoom({ ...fullYear, employer: 500, yours: 2000 })).toMatchObject({ contributed: 2500, room: 1900, excess: 0 });
    expect(hsaRoom({ ...fullYear, employer: 500, yours: 3900 })).toMatchObject({ room: 0, excess: 0 });
    expect(hsaRoom({ ...fullYear, employer: 1000, yours: 3900 })).toMatchObject({ room: 0, excess: 500 });
  });
});

describe('hsa-contribution-calculator config', () => {
  it('defaults: $1,900 of room', () => {
    const o = out(hsaContribConfig);
    expect(o.hero.value).toBe('$1,900.00');
    expect(stat(o, 'Per paycheck to max out')).toBe('$950.00');
  });
  it('boundary: one month eligible, last-month rule restores the full limit with a testing note', () => {
    expect(out(hsaContribConfig, { months: '1', yours: '0', employer: '0' }).hero.value).toBe('$366.67');
    const o = out(hsaContribConfig, { months: '1', lastMonth: 'yes', yours: '0', employer: '0' });
    expect(o.hero.value).toBe('$4,400.00');
    expect(o.notes?.some((x) => x.startsWith('Testing period'))).toBe(true);
  });
  it('flags an excess contribution', () => {
    const o = out(hsaContribConfig, { yours: '4500' });
    expect(o.hero.label).toMatch(/Over/);
    expect(o.hero.value).toBe('$600.00');
  });
  it('invalid: months outside 1-12, fractional months, negative money', () => {
    expect(errors(hsaContribConfig, { months: '13' }).months).toBeDefined();
    expect(errors(hsaContribConfig, { months: '0' }).months).toBeDefined();
    expect(errors(hsaContribConfig, { months: '6.5' }).months).toBeDefined();
    expect(errors(hsaContribConfig, { yours: '-1' }).yours).toBeDefined();
  });
});

/* ------------------------------------------------------------------ */
/* HSA vs FSA                                                          */
/* ------------------------------------------------------------------ */

const hf: HsaFsaInput = {
  coverage: 'self',
  age55: false,
  spending: 1500,
  contribution: 2500,
  employerHsa: 500,
  employerFsa: 0,
  federalPct: 22,
  statePct: 5,
  stateTaxesHsa: false,
  hsaViaPayroll: true,
  ficaPct: 7.65,
  fsaRule: 'carryover',
};

describe('hsaVsFsa', () => {
  it('defaults: HSA ahead by $820', () => {
    const r = hsaVsFsa(hf);
    expect(r.hsa.taxSavings).toBe(866.25);
    expect(r.hsa.netValue).toBe(1366.25);
    expect(r.hsa.leftover).toBe(1500);
    expect(r.fsa.leftover).toBe(1000);
    expect(r.fsa.forfeited).toBe(320); // 1,000 unused − 680 carryover
    expect(r.fsa.netValue).toBe(546.25);
    expect(r.winner).toBe('HSA');
    expect(r.difference).toBe(820);
  });

  it('grace period absorbs 2.5 months of spending; use-it-or-lose-it forfeits all', () => {
    expect(hsaVsFsa({ ...hf, fsaRule: 'grace' }).fsa.forfeited).toBe(687.5);
    expect(hsaVsFsa({ ...hf, fsaRule: 'none' }).fsa.forfeited).toBe(1000);
  });

  it('state that taxes HSA contributions and direct deposits shrink the HSA rate', () => {
    expect(hsaVsFsa({ ...hf, stateTaxesHsa: true }).hsa.taxPct).toBeCloseTo(29.65, 10);
    expect(hsaVsFsa({ ...hf, hsaViaPayroll: false }).hsa.taxPct).toBe(27);
  });

  it('caps each account at its 2026 limit', () => {
    const r = hsaVsFsa({ ...hf, contribution: 5000 });
    expect(r.hsa.yours).toBe(3900);
    expect(r.hsa.capped).toBe(1100);
    expect(r.fsa.yours).toBe(3400);
    expect(r.fsa.capped).toBe(1600);
  });

  it('boundary: spending equals the contribution, so the FSA loses nothing and ties on tax', () => {
    const r = hsaVsFsa({ ...hf, spending: 3000, employerHsa: 0 });
    expect(r.fsa.forfeited).toBe(0);
    expect(r.winner).toBe('Tie');
  });
});

describe('hsa-vs-fsa-calculator config', () => {
  it('defaults compute', () => {
    const o = out(hsaFsaConfig);
    expect(o.hero.label).toBe('HSA comes out ahead by');
    expect(o.hero.value).toBe('$820');
    expect(stat(o, 'FSA forfeiture risk')).toBe('$320');
  });
  it('FSA wins when there is no employer HSA money and the state taxes HSAs', () => {
    const o = out(hsaFsaConfig, { employerHsa: '0', stateHsa: 'yes', spending: '2500' });
    expect(o.hero.label).toBe('FSA comes out ahead by');
    expect(o.hero.value).toBe('$125');
  });
  it('invalid: blank spending, state rate over 15%', () => {
    expect(errors(hsaFsaConfig, { spending: '' }).spending).toBeDefined();
    expect(errors(hsaFsaConfig, { state: '20' }).state).toBeDefined();
    expect(errors(hsaFsaConfig, { contribution: 'abc' }).contribution).toBeDefined();
  });
});

/* ------------------------------------------------------------------ */
/* HDHP vs PPO                                                         */
/* ------------------------------------------------------------------ */

const hdhp: PlanInput = { premium: 1200, deductible: 3000, coinsPct: 20, oopMax: 6500, credits: 500 };
const ppo: PlanInput = { premium: 2400, deductible: 1000, coinsPct: 10, oopMax: 4000 };

describe('plan cost', () => {
  it('out-of-pocket: deductible, coinsurance, then the max', () => {
    expect(outOfPocket(hdhp, 2000)).toBe(2000);
    expect(outOfPocket(hdhp, 3000)).toBe(3000);
    expect(outOfPocket(hdhp, 8000)).toBe(4000);
    expect(outOfPocket(hdhp, 1e6)).toBe(6500);
    expect(oopCapPoint(hdhp)).toBe(20500);
    expect(oopCapPoint({ ...hdhp, coinsPct: 0 })).toBe(Number.POSITIVE_INFINITY);
    expect(oopCapPoint({ ...hdhp, oopMax: 3000 })).toBe(3000);
  });

  it('total cost subtracts HSA credits', () => {
    expect(planCost(hdhp, 2000)).toBe(2700);
    expect(planCost(ppo, 2000)).toBe(3500);
  });

  it('finds the single crossover for the defaults', () => {
    const xs = crossovers(hdhp, ppo);
    expect(xs).toHaveLength(1);
    expect(xs[0]).toBeCloseTo(2888.89, 2);
    expect(planCost(hdhp, xs[0])).toBeCloseTo(planCost(ppo, xs[0]), 1);
  });

  it('no crossover when one plan is never more expensive; identical plans tie everywhere', () => {
    expect(crossovers({ ...hdhp, premium: 0, credits: 5000 }, ppo)).toEqual([]);
    expect(crossovers(ppo, ppo)).toEqual([]);
  });

  it('finds crossovers inside a segment and exactly on a corner', () => {
    const b: PlanInput = { premium: 1000, deductible: 1000, coinsPct: 0, oopMax: 1000 };
    // Difference is -1,000 until 1,000 of spending, then rises 1:1: zero at 2,000.
    expect(crossovers({ premium: 0, deductible: 5000, coinsPct: 100, oopMax: 5000 }, b)).toEqual([2000]);
    // Difference hits zero exactly at the 5,000 corner, then turns positive.
    expect(crossovers({ premium: 0, deductible: 5000, coinsPct: 100, oopMax: 8000 }, { ...b, premium: 4000 })).toEqual([5000]);
  });

  it('spending table stays at 20 rows or fewer and covers both max-out points', () => {
    const levels = spendingLevels([hdhp, ppo], 2000);
    expect(levels.length).toBeLessThanOrEqual(20);
    expect(levels[0]).toBe(0);
    expect(levels[levels.length - 1]).toBeGreaterThanOrEqual(31000);
    expect(spendingLevels([{ ...hdhp, coinsPct: 1 }, ppo], 2000).length).toBeLessThanOrEqual(20);
  });
});

describe('hdhp-calculator config', () => {
  it('defaults: HDHP saves $800 at $2,000 and crosses at $2,889', () => {
    const o = out(hdhpConfig);
    expect(o.hero.value).toBe('$800');
    expect(o.hero.label).toMatch(/^The HDHP saves you/);
    expect(stat(o, 'Break-even spending')).toBe('$2,889');
    expect(o.table!.rows.length).toBeLessThanOrEqual(20);
  });
  it('boundary: spending at the crossover reads even; zero spending works', () => {
    expect(out(hdhpConfig, { spending: '0' }).hero.value).toBe('$1,700');
    const o = out(hdhpConfig, { hdhpDed: '1000', hdhpOop: '9000' });
    expect(o.notes?.some((x) => x.includes('miss the 2026 HSA rules'))).toBe(true);
  });
  it('flags a PPO max above the 2026 ACA ceiling', () => {
    const o = out(hdhpConfig, { ppoOop: '12000' });
    expect(o.notes?.some((x) => x.includes('$10,600'))).toBe(true);
  });
  it('invalid: deductible over the out-of-pocket max, coinsurance over 100%', () => {
    expect(errors(hdhpConfig, { hdhpDed: '7000' }).hdhpDed).toMatch(/can’t be more than/);
    expect(errors(hdhpConfig, { ppoDed: '5000' }).ppoDed).toBeDefined();
    expect(errors(hdhpConfig, { ppoCoins: '120' }).ppoCoins).toBeDefined();
    expect(errors(hdhpConfig, { hdhpOop: '0' }).hdhpOop).toBeDefined();
  });
});

/* ------------------------------------------------------------------ */
/* Term life                                                           */
/* ------------------------------------------------------------------ */

const life = {
  debts: 20000,
  income: 75000,
  years: 10,
  mortgage: 250000,
  education: 100000,
  existingCoverage: 75000,
  savings: 25000,
  inflationPct: 3,
  returnPct: 5,
};

describe('term life', () => {
  it('equal inflation and return give income × years', () => {
    expect(pvIncome(75000, 10, 4, 4)).toBeCloseTo(750000, 6);
    expect(pvIncome(75000, 1, 3, 5)).toBe(75000);
  });

  it('defaults: DIME $1.12M, gap $1.02M, buy $1.05M', () => {
    const r = termLife(life);
    expect(r.dime).toBe(1120000);
    expect(r.offsets).toBe(100000);
    expect(r.dimeGap).toBe(1020000);
    expect(r.incomeReplacement).toBe(688873.2);
    expect(r.suggested).toBe(1050000);
    expect(r.rows).toHaveLength(10);
  });

  it('basis choice and exact $50,000 boundaries', () => {
    expect(termLife(life, 'income').suggested).toBe(600000);
    expect(termLife({ ...life, debts: 50000 }, 'dime').suggested).toBe(1050000);
    expect(termLife({ ...life, existingCoverage: 2000000 }).suggested).toBe(0);
  });
});

describe('term-life-insurance-calculator config', () => {
  it('defaults compute', () => {
    const o = out(termLifeConfig);
    expect(o.hero.value).toBe('$1,050,000');
    expect(o.table!.rows).toHaveLength(10);
  });
  it('boundary: 50 years still fits the table limit', () => {
    expect(out(termLifeConfig, { years: '50' }).table!.rows.length).toBeLessThanOrEqual(60);
  });
  it('invalid: zero years, fractional years, inflation over 15%', () => {
    expect(errors(termLifeConfig, { years: '0' }).years).toBeDefined();
    expect(errors(termLifeConfig, { years: '2.5' }).years).toBeDefined();
    expect(errors(termLifeConfig, { inflation: '20' }).inflation).toBeDefined();
  });
});

/* ------------------------------------------------------------------ */
/* Umbrella                                                            */
/* ------------------------------------------------------------------ */

describe('umbrella', () => {
  it('defaults: $1.85M exposure rounds up to $2M', () => {
    const r = umbrella({ netWorth: 600000, income: 100000, yearsExposed: 10, riskCount: 2, perRisk: 500000 });
    expect(r.futureEarnings).toBe(250000);
    expect(r.exposure).toBe(1850000);
    expect(r.suggested).toBe(2000000);
  });
  it('boundary: exactly $2M stays $2M; nothing at risk still gets the $1M minimum', () => {
    expect(umbrella({ netWorth: 2000000, income: 0, yearsExposed: 0, riskCount: 0, perRisk: 0 }).suggested).toBe(2000000);
    expect(umbrella({ netWorth: 0, income: 0, yearsExposed: 0, riskCount: 0, perRisk: 500000 }).suggested).toBe(1000000);
  });
});

describe('umbrella-insurance-calculator config', () => {
  it('defaults: $2M and a home-limit gap note', () => {
    const o = out(umbrellaConfig);
    expect(o.hero.value).toBe('$2,000,000');
    expect(o.notes?.[0]).toMatch(/Raise home liability from \$100,000 to \$300,000/);
    expect(stat(o, 'Protection on an auto claim')).toBe('$2,300,000');
  });
  it('more risk factors push it up', () => {
    expect(out(umbrellaConfig, { pool: 'yes', rental: 'yes', boat: 'yes' }).hero.value).toBe('$4,000,000');
  });
  it('invalid: negative net worth, fractional years, unknown select value', () => {
    expect(errors(umbrellaConfig, { netWorth: '-5' }).netWorth).toBeDefined();
    expect(errors(umbrellaConfig, { years: '1.5' }).years).toBeDefined();
    expect(errors(umbrellaConfig, { dog: 'maybe' }).dog).toBeDefined();
  });
});
