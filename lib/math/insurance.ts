/**
 * Insurance cluster math: HSA vs FSA, HDHP vs PPO break-even, HSA contribution
 * room, term life need (DIME and income replacement) and umbrella sizing.
 * Pure functions, no DOM, no dates. Government figures come from lib/data.
 */
import { ceilSafe, ceilTo } from '../concrete';
import { HSA_CATCH_UP_2026, HSA_LIMIT_2026 } from '../data/insurance-2026-hsa';
import { FSA_LIMITS_2026, FSA_RULES_2026 } from '../data/insurance-2026-fsa';
import { GARNISHMENT_CAP_2026, UMBRELLA_GUIDANCE_2026 } from '../data/insurance-2026-life';

export type Coverage = 'self' | 'family';

/** Money to the cent, for display-stable results. */
export const cents = (n: number) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------ */
/* HSA limits                                                          */
/* ------------------------------------------------------------------ */

export function hsaAnnualLimit(coverage: Coverage, age55: boolean): number {
  return HSA_LIMIT_2026.value[coverage] + (age55 ? HSA_CATCH_UP_2026.value : 0);
}

export interface HsaLimitInput {
  coverage: Coverage;
  age55: boolean;
  /** Months you were HSA-eligible on the first day of the month, 1-12. */
  monthsEligible: number;
  /** Eligible on Dec 1 and choosing the last-month rule: the full-year limit applies. */
  lastMonthRule: boolean;
  /** Share of the family base limit for this HSA when spouses split it. 100 for everyone else. */
  sharePct: number;
}

export interface HsaLimitResult {
  /** Base limit for the coverage tier after the spouse split, full year. */
  baseAnnual: number;
  catchUpAnnual: number;
  /** Months used for proration (12 when the last-month rule applies). */
  monthsUsed: number;
  /** Limit for 2026 after proration, to the cent. */
  limit: number;
  usedLastMonthRule: boolean;
}

/**
 * The 2026 limit is the sum of monthly limits: 1/12 of the annual amount for each
 * month you're eligible on the first of the month (26 U.S.C. 223(b)(1)-(2)).
 * The catch-up is part of the monthly limit, so it prorates too. The last-month
 * rule (223(b)(8)) treats you as eligible all year if you're eligible on Dec 1.
 */
export function hsaLimit(i: HsaLimitInput): HsaLimitResult {
  const share = i.coverage === 'family' ? i.sharePct / 100 : 1;
  const baseAnnual = HSA_LIMIT_2026.value[i.coverage] * share;
  const catchUpAnnual = i.age55 ? HSA_CATCH_UP_2026.value : 0;
  const usedLastMonthRule = i.lastMonthRule && i.monthsEligible < 12;
  const monthsUsed = i.lastMonthRule ? 12 : i.monthsEligible;
  const limit = cents(((baseAnnual + catchUpAnnual) * monthsUsed) / 12);
  return { baseAnnual: cents(baseAnnual), catchUpAnnual, monthsUsed, limit, usedLastMonthRule };
}

export interface HsaRoomResult extends HsaLimitResult {
  contributed: number;
  room: number;
  excess: number;
}

export function hsaRoom(i: HsaLimitInput & { employer: number; yours: number }): HsaRoomResult {
  const lim = hsaLimit(i);
  const contributed = cents(i.employer + i.yours);
  const room = cents(Math.max(0, lim.limit - contributed));
  const excess = cents(Math.max(0, contributed - lim.limit));
  return { ...lim, contributed, room, excess };
}

/* ------------------------------------------------------------------ */
/* HSA vs FSA                                                          */
/* ------------------------------------------------------------------ */

export type FsaRule = 'carryover' | 'grace' | 'none';

export interface HsaFsaInput {
  coverage: Coverage;
  age55: boolean;
  /** Eligible medical, dental and vision spending you expect in 2026. */
  spending: number;
  /** What you'd put in from your own pay. */
  contribution: number;
  employerHsa: number;
  employerFsa: number;
  federalPct: number;
  statePct: number;
  /** True if your state taxes HSA contributions (California does). */
  stateTaxesHsa: boolean;
  /** True if HSA money goes in through payroll (cafeteria plan), which also skips FICA. */
  hsaViaPayroll: boolean;
  /** FICA rate your next dollar of pay is taxed at: 7.65 under the wage base, 1.45 above it. */
  ficaPct: number;
  fsaRule: FsaRule;
  /** Your plan's carryover cap. Defaults to the 2026 IRS maximum. */
  carryoverCap?: number;
}

export interface AccountResult {
  yours: number;
  employer: number;
  /** Your money the limit wouldn't take. */
  capped: number;
  taxPct: number;
  taxSavings: number;
  /** Funds left at the end of 2026. */
  leftover: number;
  /** Of the leftover, what's lost. */
  forfeited: number;
  /** Tax savings + employer money − forfeited. */
  netValue: number;
}

export interface HsaFsaResult {
  hsaLimit: number;
  fsaLimit: number;
  hsa: AccountResult;
  fsa: AccountResult;
  winner: 'HSA' | 'FSA' | 'Tie';
  difference: number;
  /** Spending the grace period can absorb (2.5 months of the same spending rate). */
  graceAbsorb: number;
}

export function hsaVsFsa(i: HsaFsaInput): HsaFsaResult {
  const hsaLim = hsaAnnualLimit(i.coverage, i.age55);
  const hsaRoomForYou = Math.max(0, hsaLim - i.employerHsa);
  const hsaYours = Math.min(i.contribution, hsaRoomForYou);
  const hsaTaxPct = i.federalPct + (i.stateTaxesHsa ? 0 : i.statePct) + (i.hsaViaPayroll ? i.ficaPct : 0);
  const hsaTax = cents((hsaYours * hsaTaxPct) / 100);
  const hsaEmployer = Math.min(i.employerHsa, hsaLim);
  const hsaLeft = Math.max(0, hsaYours + hsaEmployer - i.spending);
  const hsa: AccountResult = {
    yours: hsaYours,
    employer: hsaEmployer,
    capped: cents(i.contribution - hsaYours),
    taxPct: hsaTaxPct,
    taxSavings: hsaTax,
    leftover: cents(hsaLeft),
    forfeited: 0,
    netValue: cents(hsaTax + hsaEmployer),
  };

  const fsaLim = FSA_LIMITS_2026.value.salaryReduction;
  const fsaYours = Math.min(i.contribution, fsaLim);
  const fsaTaxPct = i.federalPct + i.statePct + i.ficaPct;
  const fsaTax = cents((fsaYours * fsaTaxPct) / 100);
  const fsaFunds = fsaYours + i.employerFsa;
  const unused = Math.max(0, fsaFunds - i.spending);
  const carry = Math.min(i.carryoverCap ?? FSA_LIMITS_2026.value.maxCarryover, FSA_LIMITS_2026.value.maxCarryover);
  const graceAbsorb = cents((i.spending * FSA_RULES_2026.value.gracePeriodMonths) / 12);
  const forfeited =
    i.fsaRule === 'carryover' ? Math.max(0, unused - carry) : i.fsaRule === 'grace' ? Math.max(0, unused - graceAbsorb) : unused;
  const fsa: AccountResult = {
    yours: fsaYours,
    employer: i.employerFsa,
    capped: cents(i.contribution - fsaYours),
    taxPct: fsaTaxPct,
    taxSavings: fsaTax,
    leftover: cents(unused),
    forfeited: cents(forfeited),
    netValue: cents(fsaTax + i.employerFsa - forfeited),
  };

  const d = cents(hsa.netValue - fsa.netValue);
  const winner = Math.abs(d) < 0.005 ? 'Tie' : d > 0 ? 'HSA' : 'FSA';
  return { hsaLimit: hsaLim, fsaLimit: fsaLim, hsa, fsa, winner, difference: Math.abs(d), graceAbsorb };
}

/* ------------------------------------------------------------------ */
/* Plan cost: HDHP vs PPO                                              */
/* ------------------------------------------------------------------ */

export interface PlanInput {
  /** Your share of premiums for the year. */
  premium: number;
  deductible: number;
  /** Your coinsurance share after the deductible, percent. */
  coinsPct: number;
  oopMax: number;
  /** Money the plan puts back in your pocket: employer HSA deposit plus tax saved on your own HSA money. */
  credits?: number;
}

/** What you pay for care at a given level of total (allowed) medical spending. */
export function outOfPocket(p: PlanInput, spending: number): number {
  const s = Math.max(0, spending);
  const raw = s <= p.deductible ? s : p.deductible + ((s - p.deductible) * p.coinsPct) / 100;
  return Math.min(p.oopMax, raw);
}

/** Total annual cost: premium + out-of-pocket − credits. */
export function planCost(p: PlanInput, spending: number): number {
  return p.premium + outOfPocket(p, spending) - (p.credits ?? 0);
}

/** Spending level where out-of-pocket hits the max. Infinity if it never does. */
export function oopCapPoint(p: PlanInput): number {
  if (p.oopMax <= p.deductible) return p.oopMax;
  if (p.coinsPct <= 0) return Number.POSITIVE_INFINITY;
  return p.deductible + ((p.oopMax - p.deductible) * 100) / p.coinsPct;
}

/** Corners of a plan's cost line. Between them, cost is linear in spending. */
function breakpoints(p: PlanInput): number[] {
  const cap = oopCapPoint(p);
  return [Math.min(p.deductible, p.oopMax), ...(Number.isFinite(cap) ? [cap] : [])];
}

/**
 * Spending levels where the cheaper plan switches. Both cost lines are piecewise
 * linear, so the difference is too: check sign changes between corners.
 */
export function crossovers(a: PlanInput, b: PlanInput): number[] {
  const xs = [...new Set([0, ...breakpoints(a), ...breakpoints(b)])].sort((x, y) => x - y);
  const f = (s: number) => planCost(a, s) - planCost(b, s);
  const sign = (v: number) => (Math.abs(v) < 0.005 ? 0 : v > 0 ? 1 : -1);
  const out: number[] = [];
  let lastSign = sign(f(xs[0]));
  let zeroStart: number | null = lastSign === 0 ? xs[0] : null;
  for (let k = 1; k < xs.length; k++) {
    const x0 = xs[k - 1];
    const x1 = xs[k];
    const f0 = f(x0);
    const f1 = f(x1);
    const s1 = sign(f1);
    if (s1 === 0) {
      if (zeroStart === null) zeroStart = x1;
      continue;
    }
    if (lastSign !== 0 && s1 !== lastSign) {
      const root = zeroStart ?? x0 + ((0 - f0) * (x1 - x0)) / (f1 - f0);
      out.push(cents(root));
    }
    lastSign = s1;
    zeroStart = null;
  }
  return out;
}

const NICE_STEPS = [100, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 250000, 500000, 1000000];

/** Evenly spaced spending levels from 0 past both plans' max-out points, at most `maxRows` rows. */
export function spendingLevels(plans: PlanInput[], spending: number, maxRows = 20): number[] {
  const finite = plans.flatMap(breakpoints).filter((x) => Number.isFinite(x));
  const top = Math.max(spending, 1000, ...finite);
  const step = NICE_STEPS.find((s) => ceilSafe(top / s) + 1 <= maxRows) ?? ceilTo(top / (maxRows - 1), 1000);
  const n = ceilSafe(top / step);
  return Array.from({ length: n + 1 }, (_, k) => k * step);
}

/* ------------------------------------------------------------------ */
/* Term life                                                           */
/* ------------------------------------------------------------------ */

/**
 * Present value of `years` of income paid at the start of each year, rising with
 * inflation, while the unspent payout earns `returnPct`. Equal rates give income × years.
 */
export function pvIncome(annual: number, years: number, inflationPct: number, returnPct: number): number {
  const g = inflationPct / 100;
  const r = returnPct / 100;
  let pv = 0;
  for (let t = 0; t < years; t++) pv += (annual * (1 + g) ** t) / (1 + r) ** t;
  return pv;
}

export interface TermLifeInput {
  /** Debts other than the mortgage, plus final expenses. */
  debts: number;
  income: number;
  years: number;
  mortgage: number;
  education: number;
  existingCoverage: number;
  savings: number;
  inflationPct: number;
  returnPct: number;
}

export interface TermLifeResult {
  dime: number;
  incomeReplacement: number;
  offsets: number;
  dimeGap: number;
  incomeGap: number;
  /** Gap for the chosen basis, rounded up to the next $50,000. */
  suggested: number;
  rows: { year: number; need: number; pv: number }[];
}

export const LIFE_ROUND_TO = 50000;

export type LifeBasis = 'max' | 'dime' | 'income';

export function termLife(i: TermLifeInput, basis: LifeBasis = 'max'): TermLifeResult {
  const dime = i.debts + i.income * i.years + i.mortgage + i.education;
  const pv = pvIncome(i.income, i.years, i.inflationPct, i.returnPct);
  const offsets = i.existingCoverage + i.savings;
  const dimeGap = Math.max(0, dime - offsets);
  const incomeGap = Math.max(0, pv - offsets);
  const g = i.inflationPct / 100;
  const r = i.returnPct / 100;
  const rows = Array.from({ length: i.years }, (_, t) => {
    const need = i.income * (1 + g) ** t;
    return { year: t + 1, need: cents(need), pv: cents(need / (1 + r) ** t) };
  });
  return {
    dime: cents(dime),
    incomeReplacement: cents(pv),
    offsets: cents(offsets),
    dimeGap: cents(dimeGap),
    incomeGap: cents(incomeGap),
    suggested: ceilTo(basis === 'dime' ? dimeGap : basis === 'income' ? incomeGap : Math.max(dimeGap, incomeGap), LIFE_ROUND_TO),
    rows,
  };
}

/* ------------------------------------------------------------------ */
/* Umbrella                                                            */
/* ------------------------------------------------------------------ */

export interface UmbrellaInput {
  netWorth: number;
  income: number;
  /** Years of future pay a judgment could reach. */
  yearsExposed: number;
  /** Count of risk factors checked: pool, teen driver, rental property, dog, boat. */
  riskCount: number;
  /** Amount added per risk factor (rule of thumb, user-editable). */
  perRisk: number;
}

export interface UmbrellaResult {
  futureEarnings: number;
  riskAddOn: number;
  exposure: number;
  suggested: number;
}

/**
 * Exposure = net worth + the slice of future pay a creditor could garnish
 * (federal cap 25% of disposable earnings) + a cushion per risk factor.
 * Rounded up to the next $1 million, the increment umbrella policies are sold in. Minimum $1 million.
 */
export function umbrella(i: UmbrellaInput): UmbrellaResult {
  const futureEarnings = (i.income * GARNISHMENT_CAP_2026.value.pctOfDisposable * i.yearsExposed) / 100;
  const riskAddOn = i.riskCount * i.perRisk;
  const exposure = Math.max(0, i.netWorth) + futureEarnings + riskAddOn;
  const step = UMBRELLA_GUIDANCE_2026.value.incrementUsd;
  const suggested = Math.max(step, ceilTo(exposure, step));
  return { futureEarnings: cents(futureEarnings), riskAddOn, exposure: cents(exposure), suggested };
}
