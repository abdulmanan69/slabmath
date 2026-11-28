/**
 * Crypto lot matching, capital gains and staking rewards tax.
 * Pure functions, no DOM, no Date. Figures come from lib/data/tax-2026-*.ts (tax year 2026).
 */
import { CAPITAL_LOSS_2026, type FilingStatus } from '../data/tax-2026-federal';
import { pos, standardDeduction, incomeTax, marginalRate, longTermGainsTax, niit } from './tax-core';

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
