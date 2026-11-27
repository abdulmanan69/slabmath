/**
 * Pay and tax math for the taxes-and-pay cluster. Pure functions, no DOM, no Date.
 * Every figure comes from lib/data/tax-2026-*.ts (tax year 2026).
 * Federal income tax here is an annualized bracket estimate, not the full
 * IRS Pub 15-T withholding method.
 */
import {
  ADDITIONAL_MEDICARE_2026,
  BRACKETS_2026,
  CAPITAL_GAINS_2026,
  CAPITAL_LOSS_2026,
  MEDICARE_2026,
  NIIT_2026,
  QBI_2026,
  SELF_EMPLOYMENT_2026,
  SOCIAL_SECURITY_2026,
  STANDARD_DEDUCTION_2026,
  type Bracket,
  type FilingStatus,
} from '../data/tax-2026-federal';
import { STATE_RULES_2026, type StateRule } from '../data/tax-2026-states';
import {
  AK_OVERTIME_2026,
  CA_OVERTIME_2026,
  CO_OVERTIME_2026,
  FLSA_OVERTIME_2026,
  NV_OVERTIME_2026,
} from '../data/tax-2026-overtime';

export type { FilingStatus };

/** Filing-status options shared by the cluster's configs. */
export const FILING_STATUS_OPTIONS: { value: FilingStatus; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'mfj', label: 'Married filing jointly' },
  { value: 'hoh', label: 'Head of household' },
  { value: 'mfs', label: 'Married filing separately' },
];

export const isFilingStatus = (v: unknown): v is FilingStatus => v === 'single' || v === 'mfj' || v === 'hoh' || v === 'mfs';

const r2 = (n: number) => Math.round(n * 100) / 100;
const pos = (n: number) => Math.max(0, n);

/* ------------------------------------------------------------------ */
/* Federal income tax                                                  */
/* ------------------------------------------------------------------ */

export function taxFromBrackets(taxable: number, brackets: Bracket[]): number {
  let tax = 0;
  let floor = 0;
  for (const b of brackets) {
    if (taxable <= floor) break;
    tax += (Math.min(taxable, b.upTo) - floor) * b.rate;
    floor = b.upTo;
  }
  return tax;
}

export const standardDeduction = (s: FilingStatus) => STANDARD_DEDUCTION_2026.value[s];

/** 2026 ordinary federal income tax on taxable income. */
export function incomeTax(taxable: number, s: FilingStatus): number {
  return taxFromBrackets(pos(taxable), BRACKETS_2026.value[s]);
}

/** Bracket rate that the next dollar of taxable income falls in. */
export function marginalRate(taxable: number, s: FilingStatus): number {
  const t = pos(taxable);
  for (const b of BRACKETS_2026.value[s]) if (t < b.upTo) return b.rate;
  return BRACKETS_2026.value[s][BRACKETS_2026.value[s].length - 1].rate;
}

/** Tax on long-term gains stacked on top of ordinary taxable income at 0/15/20%. */
export function longTermGainsTax(ordinaryTaxable: number, ltGain: number, s: FilingStatus) {
  const { zeroMax, fifteenMax } = CAPITAL_GAINS_2026.value[s];
  const base = pos(ordinaryTaxable);
  const gain = pos(ltGain);
  const at0 = Math.min(gain, pos(zeroMax - base));
  const at15 = Math.min(gain - at0, pos(fifteenMax - Math.max(base, zeroMax)));
  const at20 = gain - at0 - at15;
  return { at0, at15, at20, tax: at15 * 0.15 + at20 * 0.2 };
}

export function niit(magi: number, netInvestmentIncome: number, s: FilingStatus): number {
  return NIIT_2026.value.rate * Math.min(pos(netInvestmentIncome), pos(magi - NIIT_2026.value.threshold[s]));
}

/* ------------------------------------------------------------------ */
/* Payroll taxes                                                       */
/* ------------------------------------------------------------------ */

/** Employee FICA withholding on a year of wages. Additional Medicare uses the $200,000 employer withholding rule. */
export function employeeFica(ficaWages: number) {
  const w = pos(ficaWages);
  const ss = SOCIAL_SECURITY_2026.value.employeeRate * Math.min(w, SOCIAL_SECURITY_2026.value.wageBase);
  const medicare = MEDICARE_2026.value.employeeRate * w;
  const addl = ADDITIONAL_MEDICARE_2026.value.rate * pos(w - ADDITIONAL_MEDICARE_2026.value.withholdingThreshold);
  return { ss, medicare, addl, total: ss + medicare + addl };
}

/** Self-employment tax on net profit (Schedule SE), with Additional Medicare by filing status. */
export function selfEmploymentTax(netProfit: number, s: FilingStatus) {
  const se = SELF_EMPLOYMENT_2026.value;
  const base = netProfit * se.netEarningsFactor;
  if (base < se.minNetEarnings) return { base: pos(base), ss: 0, medicare: 0, addl: 0, total: 0, halfDeduction: 0 };
  const ss = se.ssRate * Math.min(base, SOCIAL_SECURITY_2026.value.wageBase);
  const medicare = se.medicareRate * base;
  const addl = ADDITIONAL_MEDICARE_2026.value.rate * pos(base - ADDITIONAL_MEDICARE_2026.value.threshold[s]);
  // The deduction is half of SE tax; Additional Medicare is not part of it.
  return { base, ss, medicare, addl, total: ss + medicare + addl, halfDeduction: (ss + medicare) / 2 };
}

/* ------------------------------------------------------------------ */
/* State income tax                                                    */
/* ------------------------------------------------------------------ */

export type StateTax =
  | { kind: 'none'; tax: 0 }
  | { kind: 'flat'; tax: number; rule: Extract<StateRule, { kind: 'flat' }> }
  | { kind: 'user'; tax: number; ratePct: number };

export function stateRule(state: string): StateRule | null {
  return STATE_RULES_2026[state]?.value ?? null;
}

/** State tax on a year of state wages. Unmodeled states use the user's effective rate. */
export function stateIncomeTax(state: string, wages: number, userRatePct: number): StateTax {
  const w = pos(wages);
  const rule = stateRule(state);
  if (!rule) return { kind: 'user', tax: (w * userRatePct) / 100, ratePct: userRatePct };
  if (rule.kind === 'none') return { kind: 'none', tax: 0 };
  let tax: number;
  if (rule.zeroUpTo !== undefined) {
    tax = w <= rule.zeroUpTo ? 0 : (rule.baseAtZero ?? 0) + rule.rate * (w - rule.zeroUpTo);
  } else {
    tax = rule.rate * w;
  }
  if (rule.surtax) tax += rule.surtax.rate * pos(w - rule.surtax.over);
  return { kind: 'flat', tax, rule };
}

/* ------------------------------------------------------------------ */
/* Paycheck                                                            */
/* ------------------------------------------------------------------ */

export interface PaycheckInput {
  grossPerPeriod: number;
  periods: number;
  status: FilingStatus;
  /** Traditional 401(k)/403(b): cuts income tax, not FICA. */
  retirementPerPeriod: number;
  /** Section 125 health, dental, FSA, HSA through payroll: cuts income tax and FICA. */
  section125PerPeriod: number;
  state: string;
  otherStateRatePct: number;
}

export function paycheck(i: PaycheckInput) {
  const p = i.periods;
  const gross = i.grossPerPeriod * p;
  const retirement = i.retirementPerPeriod * p;
  const s125 = i.section125PerPeriod * p;
  const ficaWages = gross - s125;
  const fica = employeeFica(ficaWages);
  const federalWages = gross - retirement - s125;
  const std = standardDeduction(i.status);
  const federalTaxable = pos(federalWages - std);
  const federal = incomeTax(federalTaxable, i.status);
  const state = stateIncomeTax(i.state, federalWages, i.otherStateRatePct);
  const totalTax = federal + fica.total + state.tax;
  const takeHome = gross - retirement - s125 - totalTax;
  const per = (n: number) => r2(n / p);
  return {
    annual: { gross, retirement, s125, federal, ss: fica.ss, medicare: fica.medicare, addl: fica.addl, state: state.tax, takeHome, federalTaxable },
    perPeriod: {
      gross: r2(i.grossPerPeriod),
      retirement: r2(i.retirementPerPeriod),
      s125: r2(i.section125PerPeriod),
      federal: per(federal),
      ss: per(fica.ss),
      medicare: per(fica.medicare + fica.addl),
      state: per(state.tax),
      takeHome: per(takeHome),
    },
    state,
    marginal: marginalRate(federalTaxable, i.status),
    effectiveFederalPct: gross > 0 ? (federal / gross) * 100 : 0,
    totalTaxPct: gross > 0 ? (totalTax / gross) * 100 : 0,
    hitsWageBase: ficaWages > SOCIAL_SECURITY_2026.value.wageBase,
    hitsAddlMedicare: ficaWages > ADDITIONAL_MEDICARE_2026.value.withholdingThreshold,
  };
}

/* ------------------------------------------------------------------ */
/* 1099 vs W-2                                                         */
/* ------------------------------------------------------------------ */

/** W-2 take-home after employee FICA and federal income tax (standard deduction). */
export function w2AfterTax(salary: number, s: FilingStatus) {
  const fica = employeeFica(salary);
  const taxable = pos(salary - standardDeduction(s));
  const tax = incomeTax(taxable, s);
  // Liability-based Additional Medicare, so both sides use the same threshold.
  const addl = ADDITIONAL_MEDICARE_2026.value.rate * pos(salary - ADDITIONAL_MEDICARE_2026.value.threshold[s]);
  const ficaTotal = fica.ss + fica.medicare + addl;
  return { fica: ficaTotal, incomeTax: tax, afterTax: salary - ficaTotal - tax };
}

/** Contractor after-tax income: SE tax, half-SE deduction, optional QBI under the 2026 threshold. */
export function contractorAfterTax(revenue: number, expenses: number, s: FilingStatus, useQbi: boolean) {
  const profit = revenue - expenses;
  const se = selfEmploymentTax(pos(profit), s);
  const agi = profit - se.halfDeduction;
  const beforeQbi = pos(agi - standardDeduction(s));
  let qbi = 0;
  let qbiCapped = false;
  if (useQbi && profit > 0) {
    if (beforeQbi <= QBI_2026.value.threshold[s]) {
      qbi = Math.min(QBI_2026.value.rate * pos(profit - se.halfDeduction), QBI_2026.value.rate * beforeQbi);
    } else {
      qbiCapped = true;
    }
  }
  const taxable = pos(beforeQbi - qbi);
  const tax = incomeTax(taxable, s);
  return { profit, se, qbi, qbiCapped, incomeTax: tax, afterTax: profit - se.total - tax };
}

export interface ContractorInput {
  salary: number;
  benefits: number;
  ptoDays: number;
  hoursPerWeek: number;
  expenses: number;
  status: FilingStatus;
  useQbi: boolean;
}

/** 1099 revenue and hourly rate that leave the same after-tax money as a W-2 offer plus its benefits. */
export function contractorRateToMatch(i: ContractorInput) {
  const w2 = w2AfterTax(i.salary, i.status);
  const target = w2.afterTax + i.benefits;
  const billableHours = i.hoursPerWeek * 52 - i.ptoDays * (i.hoursPerWeek / 5);
  let lo = i.expenses;
  let hi = i.expenses + target * 3 + 100_000;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (contractorAfterTax(mid, i.expenses, i.status, i.useQbi).afterTax < target) lo = mid;
    else hi = mid;
  }
  const revenue = hi;
  const c = contractorAfterTax(revenue, i.expenses, i.status, i.useQbi);
  const paidHoursW2 = i.hoursPerWeek * 52;
  const w2Hourly = paidHoursW2 > 0 ? i.salary / paidHoursW2 : 0;
  const rate = billableHours > 0 ? revenue / billableHours : 0;
  return {
    w2,
    target,
    revenue,
    contractor: c,
    billableHours,
    rate,
    w2Hourly,
    multiple: w2Hourly > 0 ? rate / w2Hourly : 0,
    ptoValue: (i.salary / 260) * i.ptoDays,
    employerFica: SOCIAL_SECURITY_2026.value.employerRate * Math.min(i.salary, SOCIAL_SECURITY_2026.value.wageBase) + MEDICARE_2026.value.employerRate * i.salary,
  };
}

/* ------------------------------------------------------------------ */
/* Hourly <-> salary                                                   */
/* ------------------------------------------------------------------ */

export type PayPer = 'hour' | 'week' | 'biweek' | 'semimonth' | 'month' | 'year';
export const PERIODS_PER_YEAR: Record<Exclude<PayPer, 'hour'>, number> = { week: 52, biweek: 26, semimonth: 24, month: 12, year: 1 };

export interface PayConvertInput {
  amount: number;
  per: PayPer;
  hoursPerWeek: number;
  weeksWorked: number;
  ptoDays: number;
  otHoursPerWeek: number;
}

export function payConversions(i: PayConvertInput) {
  const hoursPerDay = i.hoursPerWeek / 5;
  const paidHours = i.hoursPerWeek * i.weeksWorked + i.ptoDays * hoursPerDay;
  const otHours = i.otHoursPerWeek * i.weeksWorked;
  const equivHours = paidHours + FLSA_OVERTIME_2026.value.multiplier * otHours;
  let rate: number;
  let annual: number;
  if (i.per === 'hour') {
    rate = i.amount;
    annual = rate * equivHours;
  } else {
    annual = i.amount * PERIODS_PER_YEAR[i.per];
    rate = equivHours > 0 ? annual / equivHours : 0;
  }
  return {
    rate,
    annual,
    month: annual / 12,
    semimonth: annual / 24,
    biweek: annual / 26,
    week: annual / 52,
    paidHours,
    otHours,
    otPay: rate * FLSA_OVERTIME_2026.value.multiplier * otHours,
    ptoPay: rate * i.ptoDays * hoursPerDay,
  };
}

/* ------------------------------------------------------------------ */
/* Overtime                                                            */
/* ------------------------------------------------------------------ */

export type OvertimeState = 'federal' | 'CA' | 'AK' | 'NV' | 'CO';

export interface OvertimeResult {
  total: number;
  regular: number;
  ot15: number;
  ot2: number;
  pay: number;
  regularPay: number;
  overtimePay: number;
  /** Which rule set actually applied (NV falls back to federal at $18.00/hr or more). */
  applied: OvertimeState;
  seventhDay: boolean;
  /** Half-time premium on hours over 40 a week: the FLSA-required part. */
  flsaPremium: number;
  /** Pay under the federal rule alone, for comparison. */
  federalPay: number;
}

function federalSplit(total: number) {
  const ot15 = pos(total - FLSA_OVERTIME_2026.value.weeklyOver);
  return { regular: total - ot15, ot15, ot2: 0 };
}

/** Daily-then-weekly rule (CA, AK, NV): hours already paid as daily overtime don't count again toward 40. */
function dailyThenWeekly(days: number[], dailyOver: number, doubleOver: number | null, seventh: boolean) {
  let regular = 0;
  let ot15 = 0;
  let ot2 = 0;
  days.forEach((h, idx) => {
    if (seventh && idx === 6) {
      const first = CA_OVERTIME_2026.value.seventhDayFirstHoursAt15;
      ot15 += Math.min(h, first);
      ot2 += pos(h - first);
      return;
    }
    regular += Math.min(h, dailyOver);
    if (doubleOver === null) {
      ot15 += pos(h - dailyOver);
    } else {
      ot15 += pos(Math.min(h, doubleOver) - dailyOver);
      ot2 += pos(h - doubleOver);
    }
  });
  const weekly = pos(regular - FLSA_OVERTIME_2026.value.weeklyOver);
  return { regular: regular - weekly, ot15: ot15 + weekly, ot2 };
}

/**
 * One workweek of overtime. `days` are consecutive workweek days (up to 7).
 * If `weeklyTotal` > 0 it replaces the days, and only weekly rules can apply.
 */
export function overtimeWeek(rate: number, days: number[], state: OvertimeState, weeklyTotal = 0): OvertimeResult {
  const byTotal = weeklyTotal > 0;
  const total = byTotal ? weeklyTotal : days.reduce((a, b) => a + b, 0);
  let applied: OvertimeState = state;
  if (state === 'NV' && rate >= NV_OVERTIME_2026.value.dailyOnlyBelowRate) applied = 'federal';
  if (byTotal) applied = 'federal';

  const seventh = applied === 'CA' && days.length === 7 && days.every((h) => h > 0);
  let split: { regular: number; ot15: number; ot2: number };
  if (applied === 'CA') {
    split = dailyThenWeekly(days, CA_OVERTIME_2026.value.dailyOver, CA_OVERTIME_2026.value.dailyDoubleOver, seventh);
  } else if (applied === 'AK') {
    split = dailyThenWeekly(days, AK_OVERTIME_2026.value.dailyOver, null, false);
  } else if (applied === 'NV') {
    split = dailyThenWeekly(days, NV_OVERTIME_2026.value.dailyOver, null, false);
  } else if (applied === 'CO') {
    // Rule 4.1.2: whichever of the weekly or daily counts pays more. Both are 1.5x, so take the larger.
    const daily = days.reduce((a, h) => a + pos(h - CO_OVERTIME_2026.value.dailyOver), 0);
    const weekly = pos(total - CO_OVERTIME_2026.value.weeklyOver);
    const ot15 = Math.max(daily, weekly);
    split = { regular: total - ot15, ot15, ot2: 0 };
  } else {
    split = federalSplit(total);
  }
  const m = FLSA_OVERTIME_2026.value.multiplier;
  const regularPay = split.regular * rate;
  const overtimePay = split.ot15 * rate * m + split.ot2 * rate * 2;
  const fed = federalSplit(total);
  return {
    total,
    ...split,
    pay: regularPay + overtimePay,
    regularPay,
    overtimePay,
    applied,
    seventhDay: seventh,
    flsaPremium: fed.ot15 * rate * (m - 1),
    federalPay: fed.regular * rate + fed.ot15 * rate * m,
  };
}

/* ------------------------------------------------------------------ */
/* Dates (text YYYY-MM-DD, never Date objects)                          */
/* ------------------------------------------------------------------ */

export interface IsoDate {
  y: number;
  m: number;
  d: number;
  /** Days since 1970-01-01, for differences. */
  day: number;
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y: number, m: number) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

/** Civil date to day number (Howard Hinnant's days_from_civil). */
function dayNumber(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function parseIsoDate(raw: string): IsoDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 2009 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return null;
  return { y, m: mo, d, day: dayNumber(y, mo, d) };
}

/**
 * Long-term means held more than one year. The holding period starts the day after
 * purchase, so a sale on the one-year anniversary is still short-term.
 */
export function isLongTerm(buy: IsoDate, sell: IsoDate): boolean {
  const annivDay = buy.m === 2 && buy.d === 29 ? 28 : buy.d;
  const anniversary = dayNumber(buy.y + CAPITAL_LOSS_2026.value.longTermAfterYears, buy.m, annivDay);
  return sell.day > anniversary;
}

/* ------------------------------------------------------------------ */
/* Crypto lots                                                         */
/* ------------------------------------------------------------------ */

export type LotMethod = 'fifo' | 'hifo' | 'specific';

export interface Lot {
  label: string;
  date: IsoDate;
  qty: number;
  price: number;
  fees: number;
}

export interface LotUse {
  label: string;
  date: IsoDate;
  qty: number;
  basis: number;
  proceeds: number;
  gain: number;
  longTerm: boolean;
  daysHeld: number;
}

export interface SaleInput {
  date: IsoDate;
  qty: number;
  price: number;
  fees: number;
}

const unitCost = (l: Lot) => (l.qty > 0 ? l.price + l.fees / l.qty : l.price);

/** Match a sale against lots. Lots bought after the sale date are skipped. Returns null if there isn't enough. */
export function matchLots(lots: Lot[], sale: SaleInput, method: LotMethod): { uses: LotUse[]; available: number } | { uses: null; available: number } {
  const eligible = lots.map((l, idx) => ({ l, idx })).filter(({ l }) => l.date.day <= sale.date.day);
  const available = eligible.reduce((a, { l }) => a + l.qty, 0);
  if (available + 1e-12 < sale.qty) return { uses: null, available };
  const order = [...eligible];
  if (method === 'fifo') order.sort((a, b) => a.l.date.day - b.l.date.day || a.idx - b.idx);
  if (method === 'hifo') order.sort((a, b) => unitCost(b.l) - unitCost(a.l) || a.idx - b.idx);
  const netProceeds = sale.qty * sale.price - sale.fees;
  let left = sale.qty;
  const uses: LotUse[] = [];
  for (const { l } of order) {
    if (left <= 1e-12) break;
    const q = Math.min(l.qty, left);
    left -= q;
    const basis = q * unitCost(l);
    const proceeds = netProceeds * (q / sale.qty);
    uses.push({
      label: l.label,
      date: l.date,
      qty: q,
      basis,
      proceeds,
      gain: proceeds - basis,
      longTerm: isLongTerm(l.date, sale.date),
      daysHeld: sale.date.day - l.date.day,
    });
  }
  return { uses, available };
}

/**
 * Federal tax added by short- and long-term gains, on top of other income (before the
 * standard deduction). Nets gains and losses, deducts up to $3,000 of net loss,
 * stacks long-term gains at 0/15/20% and adds NIIT. Assumes the other income is not investment income.
 */
export function gainsTax(status: FilingStatus, otherIncome: number, st: number, lt: number) {
  let stNet = st;
  let ltNet = lt;
  let loss = 0;
  if (st < 0 || lt < 0) {
    const total = st + lt;
    if (total <= 0) {
      loss = -total;
      stNet = 0;
      ltNet = 0;
    } else if (st < 0) {
      stNet = 0;
      ltNet = total;
    } else {
      stNet = total;
      ltNet = 0;
    }
  }
  const limit = status === 'mfs' ? CAPITAL_LOSS_2026.value.limitMfs : CAPITAL_LOSS_2026.value.limit;
  const lossDeduction = Math.min(loss, limit);
  const carryover = loss - lossDeduction;
  const std = standardDeduction(status);
  const baseTaxable = pos(otherIncome - std);
  const baseTax = incomeTax(baseTaxable, status);
  const taxable = pos(otherIncome - std + stNet + ltNet - lossDeduction);
  const ordinaryTaxable = pos(taxable - ltNet);
  const ltTaxed = taxable - ordinaryTaxable;
  const ordinaryTax = incomeTax(ordinaryTaxable, status);
  const lt0 = longTermGainsTax(ordinaryTaxable, ltTaxed, status);
  const magi = otherIncome + stNet + ltNet - lossDeduction;
  const niitTax = niit(magi, stNet + ltNet, status);
  const shortTermTax = ordinaryTax - baseTax;
  const federal = shortTermTax + lt0.tax + niitTax;
  return {
    stNet,
    ltNet,
    lossDeduction,
    carryover,
    shortTermTax,
    longTermTax: lt0.tax,
    ltBreakdown: lt0,
    niit: niitTax,
    federal,
    marginal: marginalRate(ordinaryTaxable, status),
    taxable,
  };
}

/* ------------------------------------------------------------------ */
/* Staking rewards                                                     */
/* ------------------------------------------------------------------ */

export interface Reward {
  date: IsoDate;
  qty: number;
  fmv: number;
}

/** Ordinary income tax added by rewards, grouped by the calendar year they were received. 2026 brackets for every year. */
export function rewardsTax(status: FilingStatus, otherIncome: number, rewards: Reward[]) {
  const byYear = new Map<number, number>();
  for (const r of rewards) byYear.set(r.date.y, (byYear.get(r.date.y) ?? 0) + r.qty * r.fmv);
  const std = standardDeduction(status);
  const base = pos(otherIncome - std);
  let tax = 0;
  let topMarginal = marginalRate(base, status);
  for (const income of byYear.values()) {
    // Unused standard deduction absorbs rewards first.
    const withRewards = pos(otherIncome - std + income);
    tax += incomeTax(withRewards, status) - incomeTax(base, status);
    topMarginal = Math.max(topMarginal, marginalRate(withRewards, status));
  }
  const income = [...byYear.values()].reduce((a, b) => a + b, 0);
  return { income, tax, byYear, topMarginal };
}
