import { describe, expect, it } from 'vitest';
import {
  alimony,
  childSupport,
  coAmount,
  coTerm,
  creditedYears,
  ilAmount,
  ilDurationFactor,
  isEqualTime,
  maMaxMonths,
  msObligation,
  nvObligation,
  nySupport,
  severance,
  severanceWeeks,
  supplementalWithholding,
  txMaxYears,
  txSupport,
  wiShared,
  wiStandard,
  type AlimonyInput,
  type ChildSupportInput,
  type SeveranceInput,
} from './legal';
import { CO_TERM_TABLE } from '../data/legal-alimony-2026';
import { STATES } from '../data/legal-state-links-2026';
import { CHILD_SUPPORT_LINKS } from '../data/legal-child-support-links-2026';
import { ALIMONY_STATUTES } from '../data/legal-alimony-statutes-2026';
import { runConfig } from '../validate';
import severanceConfig from '../../tools/legal/configs/severance-pay-calculator';
import childSupportConfig from '../../tools/legal/configs/child-support-calculator';
import alimonyConfig from '../../tools/legal/configs/alimony-calculator';
import type { SimpleOutput } from '../../tools/types';

const out = (r: ReturnType<typeof runConfig>) => {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.output as SimpleOutput;
};

/* ------------------------------ Severance ------------------------------ */

const sev: SeveranceInput = {
  annualPay: 72_000,
  years: 6.5,
  weeksPerYear: 2,
  partial: 'down',
  minWeeks: 4,
  maxWeeks: 26,
  ptoHours: 40,
  benefitMonths: 3,
  benefitMonthly: 650,
  ytdWages: 60_000,
  stateRatePct: 0,
};

function sevOk(i: Partial<SeveranceInput> = {}) {
  const r = severance({ ...sev, ...i });
  if ('error' in r) throw new Error(r.error);
  return r;
}

describe('severance: normal', () => {
  it('6.5 years at 2 weeks, completed years only = 12 weeks', () => {
    const r = sevOk();
    expect(r.creditedYears).toBe(6);
    expect(r.weeks).toBe(12);
    expect(r.severancePay).toBeCloseTo(16_615.38, 2);
    expect(r.ptoPay).toBeCloseTo(1_384.62, 2);
    expect(r.cashTotal).toBeCloseTo(18_000, 6);
    expect(r.benefitsValue).toBe(1_950);
    expect(r.packageValue).toBeCloseTo(19_950, 6);
  });

  it('withholds 22% federal, 6.2% Social Security and 1.45% Medicare (Pub. 15, 2026)', () => {
    const w = sevOk().withholding;
    expect(w.federal).toBeCloseTo(3_960, 6);
    expect(w.socialSecurity).toBeCloseTo(1_116, 6);
    expect(w.medicare).toBeCloseTo(261, 6);
    expect(w.additionalMedicare).toBe(0);
    expect(sevOk().netCash).toBeCloseTo(12_663, 6);
  });

  it('partial-year options', () => {
    expect(creditedYears(6.5, 'prorate')).toBe(6.5);
    expect(creditedYears(6.5, 'up')).toBe(7);
    expect(creditedYears(6, 'up')).toBe(6);
    expect(sevOk({ partial: 'prorate' }).weeks).toBe(13);
  });

  it('defaults run through the config', () => {
    const o = out(runConfig(severanceConfig));
    expect(o.hero.value).toBe('$16,615');
  });
});

describe('severance: boundaries', () => {
  it('cap and minimum', () => {
    expect(severanceWeeks(20, 2, 'down', 4, 26)).toMatchObject({ weeks: 26, limitedBy: 'max', formula: 40 });
    expect(severanceWeeks(1, 2, 'down', 4, 26)).toMatchObject({ weeks: 4, limitedBy: 'min' });
    expect(severanceWeeks(13, 2, 'down', 4, 26)).toMatchObject({ weeks: 26, limitedBy: null });
    expect(severanceWeeks(40, 2, 'down', 0, 0)).toMatchObject({ weeks: 80, limitedBy: null });
  });

  it('Social Security stops at the $184,500 wage base', () => {
    expect(supplementalWithholding(18_000, 180_000, 0).socialSecurity).toBeCloseTo(279, 6);
    expect(supplementalWithholding(18_000, 184_500, 0).socialSecurity).toBe(0);
    expect(supplementalWithholding(18_000, 250_000, 0).socialSecurity).toBe(0);
  });

  it('Additional Medicare 0.9% only on wages over $200,000', () => {
    expect(supplementalWithholding(18_000, 190_000, 0).additionalMedicare).toBeCloseTo(72, 6);
    expect(supplementalWithholding(18_000, 250_000, 0).additionalMedicare).toBeCloseTo(162, 6);
    expect(supplementalWithholding(10_000, 190_000, 0).additionalMedicare).toBe(0);
  });

  it('37% on supplemental wages over $1 million', () => {
    expect(supplementalWithholding(1_200_000, 0, 0).federal).toBeCloseTo(220_000 + 74_000, 6);
    expect(supplementalWithholding(1_000_000, 0, 0).federal).toBeCloseTo(220_000, 6);
  });

  it('state rate applies to the whole payment', () => {
    expect(supplementalWithholding(10_000, 0, 5).state).toBeCloseTo(500, 6);
  });

  it('zero years still pays the minimum', () => {
    expect(sevOk({ years: 0 }).weeks).toBe(4);
  });
});

describe('severance: invalid', () => {
  it('minimum above maximum', () => {
    expect(severance({ ...sev, minWeeks: 30, maxWeeks: 26 })).toMatchObject({ field: 'maxWeeks' });
    const r = runConfig(severanceConfig, { min: '30', max: '26' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.max).toMatch(/higher than the maximum/);
  });

  it('field errors', () => {
    const zero = runConfig(severanceConfig, { pay: '0' });
    expect(zero.ok).toBe(false);
    if (!zero.ok) expect(zero.errors.pay).toMatch(/greater than 0/);
    const neg = runConfig(severanceConfig, { years: '-1' });
    expect(neg.ok).toBe(false);
    const state = runConfig(severanceConfig, { state: '20' });
    expect(state.ok).toBe(false);
    if (!state.ok) expect(state.errors.state).toMatch(/more than 15/);
  });
});

/* ---------------------------- Child support ---------------------------- */

const cs: ChildSupportInput = { state: 'TX', children: 1, yourIncome: 60_000, otherIncome: 45_000, yourNights: 80, otherChildren: 0 };
const amount = (i: Partial<ChildSupportInput>) => {
  const r = childSupport({ ...cs, ...i });
  if (r.kind !== 'amount') throw new Error(`expected amount, got ${r.reason}`);
  return r;
};

/** Tex. Fam. Code 154.129(a) multiple family table: rows = other children 0-7, columns = children before the court 1-7. */
const TX_154_129 = [
  [20.0, 25.0, 30.0, 35.0, 40.0, 40.0, 40.0],
  [17.5, 22.5, 27.38, 32.2, 37.33, 37.71, 38.0],
  [16.0, 20.63, 25.2, 30.33, 35.43, 36.0, 36.44],
  [14.75, 19.0, 24.0, 29.0, 34.0, 34.67, 35.2],
  [13.6, 18.33, 23.14, 28.0, 32.89, 33.6, 34.18],
  [13.33, 17.86, 22.5, 27.22, 32.0, 32.73, 33.33],
  [13.14, 17.5, 22.0, 26.6, 31.27, 32.0, 32.62],
  [13.0, 17.22, 21.6, 26.09, 30.67, 31.38, 32.0],
];
/** 154.129(b) low-income multiple family table. */
const TX_154_129_LOW = [
  [15.0, 20.0, 25.0, 30.0, 35.0, 35.0, 35.0],
  [13.5, 18.33, 23.13, 27.9, 32.96, 33.25, 33.47],
  [12.5, 17.0, 21.5, 26.5, 31.5, 31.94, 32.28],
  [11.63, 15.8, 20.63, 25.5, 30.41, 30.92, 31.33],
  [10.8, 15.33, 20.0, 24.75, 29.56, 30.1, 30.55],
  [10.63, 15.0, 19.53, 24.17, 28.88, 29.43, 29.9],
  [10.5, 14.75, 19.17, 23.7, 28.32, 28.88, 29.35],
  [10.41, 14.56, 18.88, 23.32, 27.85, 28.4, 28.88],
];

describe('child support: Texas', () => {
  it('normal: $5,000 net a month, 1 child = 20% = $1,000', () => {
    const r = amount({});
    expect(r.monthly).toBeCloseTo(1_000, 6);
    expect(r.payer).toBe('you');
  });

  it('caps at $11,700 of net resources: one child = $2,340', () => {
    expect(txSupport(16_000, 1).monthly).toBeCloseTo(2_340, 6);
    expect(txSupport(11_700, 2).monthly).toBeCloseTo(2_925, 6);
    expect(txSupport(16_000, 1).aboveCap).toBe(true);
  });

  it('low-income schedule below $1,000 a month, standard at exactly $1,000', () => {
    expect(txSupport(900, 2).monthly).toBeCloseTo(180, 6);
    expect(txSupport(999.99, 1).low).toBe(true);
    expect(txSupport(1_000, 1).monthly).toBeCloseTo(200, 6);
  });

  it('six or more children use the five-child floor', () => {
    expect(txSupport(5_000, 6).monthly).toBeCloseTo(2_000, 6);
  });

  it('154.128 credit method matches the 154.129 tables', () => {
    for (let o = 0; o <= 7; o++) {
      for (let c = 1; c <= 7; c++) {
        expect(txSupport(10_000, c, o).effectivePct * 100).toBeCloseTo(TX_154_129[o][c - 1], 1);
        expect(txSupport(900, c, o).effectivePct * 100).toBeCloseTo(TX_154_129_LOW[o][c - 1], 1);
      }
    }
    expect(amount({ otherChildren: 1 }).monthly).toBeCloseTo(875, 6);
  });

  it('the parent with fewer nights pays', () => {
    const r = amount({ yourNights: 300 });
    expect(r.payer).toBe('other');
    expect(r.monthly).toBeCloseTo(750, 6);
  });

  it('exactly equal time returns no number', () => {
    expect(isEqualTime(182)).toBe(true);
    expect(isEqualTime(183)).toBe(true);
    expect(isEqualTime(181)).toBe(false);
    expect(childSupport({ ...cs, yourNights: 182 }).kind).toBe('none');
  });
});

describe('child support: New York', () => {
  it('normal: 17% of combined income, prorated', () => {
    const r = amount({ state: 'NY' });
    expect(r.monthly).toBeCloseTo(850, 6);
  });

  it('combined income cap of $193,000 (2026)', () => {
    const r = nySupport(200_000, 100_000, 2);
    expect(r.aboveCap).toBe(true);
    expect(r.annual).toBeCloseTo(193_000 * 0.25 * (2 / 3), 6);
    expect(r.allIncome).toBeCloseTo(50_000, 6);
  });

  it('self-support reserve and poverty guideline floors', () => {
    expect(nySupport(20_000, 30_000, 1)).toMatchObject({ annual: 600, rule: 'reserve' });
    expect(nySupport(24_000, 30_000, 1).annual).toBeCloseTo(2_454, 6);
    expect(nySupport(15_000, 30_000, 1)).toMatchObject({ annual: 300, rule: 'poverty' });
    expect(nySupport(0, 0, 1)).toMatchObject({ annual: 300 });
  });

  it('five or more children use 35%', () => {
    expect(nySupport(100_000, 0, 7).annual).toBeCloseTo(35_000, 6);
  });

  it('equal time returns no number', () => {
    expect(childSupport({ ...cs, state: 'NY', yourNights: 183 }).kind).toBe('none');
  });
});

describe('child support: Nevada', () => {
  it('normal and tiered schedule', () => {
    expect(amount({ state: 'NV' }).monthly).toBeCloseTo(800, 6);
    expect(nvObligation(12_000, 1)).toBeCloseTo(1_360, 6);
    expect(nvObligation(6_000, 2)).toBeCloseTo(1_320, 6);
    expect(nvObligation(12_000, 5)).toBeCloseTo(2_550, 6);
  });

  it('joint custody offset at equal time', () => {
    const r = amount({ state: 'NV', yourNights: 182 });
    expect(r.monthly).toBeCloseTo(200, 6);
    expect(r.payer).toBe('you');
  });

  it('shared but unequal time returns no number', () => {
    expect(childSupport({ ...cs, state: 'NV', yourNights: 120 }).kind).toBe('none');
    expect(childSupport({ ...cs, state: 'NV', yourNights: 91 }).kind).toBe('amount');
  });
});

describe('child support: Mississippi', () => {
  it('normal: 14% of adjusted gross income', () => {
    expect(amount({ state: 'MS' }).monthly).toBeCloseTo(700, 6);
    expect(msObligation(5_000, 5)).toBeCloseTo(1_300, 6);
    expect(msObligation(5_000, 9)).toBeCloseTo(1_300, 6);
  });

  it('equal time: higher earner pays the difference (HB 1662, 2026)', () => {
    const r = amount({ state: 'MS', children: 2, yourNights: 183 });
    expect(r.monthly).toBeCloseTo(250, 6);
    expect(r.payer).toBe('you');
  });

  it('flags the written-finding thresholds', () => {
    expect(amount({ state: 'MS', yourIncome: 120_000 }).notes.join(' ')).toMatch(/written finding/);
    expect(amount({ state: 'MS', yourIncome: 9_000 }).notes.join(' ')).toMatch(/over \$100,000 or under \$10,000/);
  });
});

describe('child support: Wisconsin', () => {
  it('normal: 17% of gross', () => {
    expect(amount({ state: 'WI' }).monthly).toBeCloseTo(850, 6);
  });

  it('high-income tiers match the DCF example ($14,000, 2 children = $3,075)', () => {
    const r = wiStandard(14_000, 2);
    expect(r.monthly).toBeCloseTo(3_075, 6);
    expect(r.flat).toBeCloseTo(3_500, 6);
    expect(wiStandard(7_000, 1)).toMatchObject({ high: false });
  });

  it('shared placement matches the DCF example (B pays $375)', () => {
    expect(wiShared(3_000, 2_000, 146, 2)).toBeCloseTo(375, 6);
    const r = amount({ state: 'WI', children: 2, yourIncome: 36_000, otherIncome: 24_000, yourNights: 146 });
    expect(r.monthly).toBeCloseTo(375, 6);
    expect(r.payer).toBe('you');
  });

  it('no number under the low-income line ($1,995 a month in 2026)', () => {
    expect(childSupport({ ...cs, state: 'WI', yourIncome: 20_000 }).kind).toBe('none');
    expect(amount({ state: 'WI', yourIncome: 23_940 }).monthly).toBeCloseTo(339.15, 6);
  });

  it('no number for shared placement with a high earner', () => {
    expect(childSupport({ ...cs, state: 'WI', yourIncome: 120_000, yourNights: 150 }).kind).toBe('none');
  });
});

describe('child support: other states and links', () => {
  it('unsupported state gives the official calculator, no number', () => {
    const r = childSupport({ ...cs, state: 'CA' });
    expect(r.kind).toBe('none');
    if (r.kind === 'none') expect(r.link.url).toBe('https://childsupport.ca.gov/guideline-calculator/');
    const o = out(runConfig(childSupportConfig, { state: 'CA' }));
    expect(o.hero.value).toBe('No estimate');
    expect(o.hero.value).not.toMatch(/\d/);
  });

  it('every state and DC has an https child support link and alimony statute', () => {
    expect(STATES).toHaveLength(51);
    for (const s of STATES) {
      expect(CHILD_SUPPORT_LINKS[s.code]?.sourceUrl, s.code).toMatch(/^https:\/\//);
      expect(ALIMONY_STATUTES[s.code]?.sourceUrl, s.code).toMatch(/^https:\/\//);
    }
  });

  it('no supported or unsupported state ever throws', () => {
    for (const s of STATES) {
      for (const nights of [0, 80, 150, 182, 300, 365]) {
        expect(() => childSupport({ ...cs, state: s.code, yourNights: nights })).not.toThrow();
      }
    }
  });
});

describe('child support: invalid input', () => {
  it('rejects zero children, too many nights and negative income', () => {
    const kids = runConfig(childSupportConfig, { kids: '0' });
    expect(kids.ok).toBe(false);
    const nights = runConfig(childSupportConfig, { nights: '400' });
    expect(nights.ok).toBe(false);
    if (!nights.ok) expect(nights.errors.nights).toMatch(/365/);
    const neg = runConfig(childSupportConfig, { you: '-5' });
    expect(neg.ok).toBe(false);
  });

  it('defaults compute', () => {
    expect(out(runConfig(childSupportConfig)).hero.value).toBe('$1,000.00');
  });
});

/* ------------------------------- Alimony ------------------------------- */

const al: AlimonyInput = { state: 'IL', higherGross: 120_000, lowerGross: 40_000, higherNet: 90_000, lowerNet: 34_000, years: 12, months: 0, priorSupport: false };
const alOk = (i: Partial<AlimonyInput>) => {
  const r = alimony({ ...al, ...i });
  if ('error' in r) throw new Error(r.error);
  return r;
};
/** Monthly figure of a formula or cap result. */
const alMonthly = (i: Partial<AlimonyInput>) => {
  const r = alOk(i);
  if (r.kind === 'none') throw new Error(`expected a number, got ${r.reason}`);
  return r.monthly;
};

describe('alimony: Illinois', () => {
  it('normal: 40% combined-net cap binds', () => {
    expect(ilAmount(90_000, 34_000)).toBeCloseTo(15_600, 6);
    const r = alOk({});
    expect(r.kind).toBe('formula');
    if (r.kind === 'formula') {
      expect(r.monthly).toBeCloseTo(1_300, 6);
      expect(r.termMonths).toBeCloseTo(144 * 0.52, 6);
    }
  });

  it('formula binds when the payee has little income', () => {
    expect(ilAmount(150_000, 0)).toBeCloseTo(50_000, 6);
    expect(ilAmount(90_000, 60_000)).toBe(0);
  });

  it('duration factors at the bracket edges', () => {
    expect(ilDurationFactor(4 + 11 / 12)).toBe(0.2);
    expect(ilDurationFactor(5)).toBe(0.24);
    expect(ilDurationFactor(19.99)).toBe(0.8);
    expect(ilDurationFactor(20)).toBeNull();
  });

  it('no guideline at $500,000 combined gross or with a prior obligation', () => {
    expect(alOk({ higherGross: 460_000 }).kind).toBe('none');
    expect(alOk({ higherGross: 459_999 }).kind).toBe('formula');
    expect(alOk({ priorSupport: true }).kind).toBe('none');
  });
});

describe('alimony: Colorado', () => {
  it('normal: 40% of combined minus lower, x 0.8 at $10,000 combined', () => {
    expect(coAmount(8_000, 2_000)).toBeCloseTo(1_600, 6);
    expect(coAmount(10_000, 2_000)).toBeCloseTo(2_100, 6);
    const r = alOk({ state: 'CO', higherGross: 96_000, lowerGross: 24_000 });
    expect(r.kind).toBe('formula');
    if (r.kind === 'formula') {
      expect(r.monthly).toBeCloseTo(1_600, 6);
      expect(r.termMonths).toBe(71);
    }
  });

  it('term table: 36 months = 11, 240 = 120, and matches the statutory percentages', () => {
    expect(coTerm(36)).toBe(11);
    expect(coTerm(240)).toBe(120);
    expect(coTerm(35)).toBeNull();
    expect(coTerm(241)).toBeNull();
    expect(CO_TERM_TABLE.value).toHaveLength(205);
    for (let m = 36; m <= 240; m++) {
      const pct = Math.min(31 + (m - 36) / 6, 50);
      expect(coTerm(m), `month ${m}`).toBe(Math.floor((m * pct) / 100 + 0.5 + 1e-9));
    }
  });

  it('under 3 years or over $240,000 combined: no amount', () => {
    expect(alOk({ state: 'CO', years: 2, months: 11 }).kind).toBe('none');
    const big = alOk({ state: 'CO', higherGross: 220_000, lowerGross: 40_000 });
    expect(big.kind).toBe('none');
    if (big.kind === 'none') expect(big.termText).toBe('71 months');
  });
});

describe('alimony: caps (Texas, Massachusetts, Florida)', () => {
  it('Texas: lesser of $5,000 or 20% of gross', () => {
    expect(alMonthly({ state: 'TX' })).toBeCloseTo(2_000, 6);
    expect(alMonthly({ state: 'TX', higherGross: 360_000 })).toBe(5_000);
    expect(txMaxYears(12).years).toBe(5);
    expect(txMaxYears(25).years).toBe(7);
    expect(txMaxYears(35).years).toBe(10);
    expect(txMaxYears(8).years).toBeNull();
    expect(txMaxYears(20).text).toMatch(/overlap/);
  });

  it('Massachusetts: 30-35% of the gross difference, 70% of months for 10-15 years', () => {
    const r = alOk({ state: 'MA' });
    expect(r.kind).toBe('cap');
    if (r.kind === 'cap') {
      expect(r.monthlyLow).toBeCloseTo(2_000, 6);
      expect(r.monthly).toBeCloseTo(2_333.33, 2);
      expect(r.termMonths).toBeCloseTo(100.8, 6);
    }
    expect(maMaxMonths(60)).toBe(30);
    expect(maMaxMonths(61)).toBeCloseTo(36.6, 6);
    expect(maMaxMonths(241)).toBeNull();
  });

  it('Florida: 35% of the net difference, 60% of a moderate marriage', () => {
    const r = alOk({ state: 'FL' });
    expect(alMonthly({ state: 'FL' })).toBeCloseTo((0.35 * 56_000) / 12, 6);
    if (r.kind === 'cap') expect(r.termMonths).toBeCloseTo(86.4, 6);
    const short = alOk({ state: 'FL', years: 9, months: 11 });
    if (short.kind === 'cap') expect(short.termMonths).toBeCloseTo(119 * 0.5, 6);
    const long = alOk({ state: 'FL', years: 20 });
    if (long.kind === 'cap') expect(long.termMonths).toBeCloseTo(240 * 0.75, 6);
    expect(alOk({ state: 'FL', years: 2, months: 11 }).kind).toBe('none');
  });
});

describe('alimony: factor states and invalid input', () => {
  it('New York and factor states return no number', () => {
    expect(alOk({ state: 'NY' }).kind).toBe('none');
    const ca = alOk({ state: 'CA' });
    expect(ca.kind).toBe('none');
    if (ca.kind === 'none') expect(ca.link.label).toBe('Cal. Fam. Code § 4320');
    const o = out(runConfig(alimonyConfig, { state: 'OH' }));
    expect(o.hero.value).toBe('No estimate');
  });

  it('rejects swapped incomes and net above gross', () => {
    expect(alimony({ ...al, lowerGross: 200_000 })).toMatchObject({ field: 'lowerGross' });
    const r = runConfig(alimonyConfig, { lg: '200,000' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.lg).toMatch(/Swap/);
    const net = runConfig(alimonyConfig, { hn: '130,000' });
    expect(net.ok).toBe(false);
    if (!net.ok) expect(net.errors.hn).toMatch(/more than gross/);
    const months = runConfig(alimonyConfig, { months: '12' });
    expect(months.ok).toBe(false);
  });

  it('defaults compute', () => {
    expect(out(runConfig(alimonyConfig)).hero.value).toBe('$1,300.00');
  });
});
