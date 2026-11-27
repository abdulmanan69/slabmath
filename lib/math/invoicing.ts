/**
 * Invoicing math: calendar dates without the Date object, invoice totals in
 * whole cents, late fees, early-payment discounts and the clause text the
 * invoice generator prints. Pure and deterministic, so the server render and
 * the client render always agree.
 */
import { ceilSafe } from '../concrete';

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

export interface CivilDate {
  y: number;
  m: number;
  d: number;
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

/** "2026-12-01" -> { y: 2026, m: 12, d: 1 }. Rejects impossible dates like 2026-02-30. */
export function parseISODate(raw: string): CivilDate | null {
  const s = raw.trim();
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

/** Days since 1970-01-01 for a proleptic Gregorian date (H. Hinnant's days_from_civil). */
export function toDayNumber({ y, m, d }: CivilDate): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function fromDayNumber(n: number): CivilDate {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}

/** 0 = Sunday ... 6 = Saturday. 1970-01-01 was a Thursday. */
export function weekdayIndex(date: CivilDate): number {
  return (((toDayNumber(date) + 4) % 7) + 7) % 7;
}

export function weekdayName(date: CivilDate): string {
  return WEEKDAYS[weekdayIndex(date)];
}

export function addDays(date: CivilDate, days: number): CivilDate {
  return fromDayNumber(toDayNumber(date) + days);
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatISO({ y, m, d }: CivilDate): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** "Dec 31, 2026" */
export function formatShort({ y, m, d }: CivilDate): string {
  return `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`;
}

/** "December 31, 2026" */
export function formatLong({ y, m, d }: CivilDate): string {
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "Thursday, December 31, 2026" */
export function formatWithWeekday(date: CivilDate): string {
  return `${weekdayName(date)}, ${formatLong(date)}`;
}

export interface DueDate {
  /** Calendar due date: invoice date + term days. */
  due: CivilDate;
  /** The date to expect payment after an optional weekend roll. Same as `due` when nothing moved. */
  payBy: CivilDate;
  rolled: boolean;
  /** Days from the invoice date to payBy. */
  days: number;
}

/**
 * Net terms count calendar days after the invoice date: Net 30 on Dec 1 is Dec 31.
 * With rollWeekend, a Saturday or Sunday due date moves to the next Monday.
 * Holidays aren't moved.
 */
export function dueDate(invoice: CivilDate, termDays: number, rollWeekend = false): DueDate {
  if (!Number.isInteger(termDays) || termDays < 0) throw new RangeError('termDays must be a whole number, 0 or more');
  const due = addDays(invoice, termDays);
  const wd = weekdayIndex(due);
  const shift = rollWeekend ? (wd === 6 ? 2 : wd === 0 ? 1 : 0) : 0;
  const payBy = addDays(due, shift);
  return { due, payBy, rolled: shift > 0, days: termDays + shift };
}

/* ------------------------------------------------------------------ */
/* Payment terms                                                       */
/* ------------------------------------------------------------------ */

export interface Term {
  value: string;
  label: string;
  days: number;
}

/** Terms offered on the invoice generator. */
export const INVOICE_TERMS: Term[] = [
  { value: 'receipt', label: 'Due on receipt', days: 0 },
  { value: 'net15', label: 'Net 15', days: 15 },
  { value: 'net30', label: 'Net 30', days: 30 },
  { value: 'net45', label: 'Net 45', days: 45 },
  { value: 'net60', label: 'Net 60', days: 60 },
];

/** Terms offered on the net-30 calculator. */
export const NET_TERMS: Term[] = [
  { value: '7', label: 'Net 7', days: 7 },
  { value: '10', label: 'Net 10', days: 10 },
  { value: '15', label: 'Net 15', days: 15 },
  { value: '30', label: 'Net 30', days: 30 },
  { value: '45', label: 'Net 45', days: 45 },
  { value: '60', label: 'Net 60', days: 60 },
  { value: '90', label: 'Net 90', days: 90 },
];

/* ------------------------------------------------------------------ */
/* Money                                                               */
/* ------------------------------------------------------------------ */

/** Dollars -> whole cents, rounding half up. toFixed strips float tails: 1.005 * 100 is 100.4999... */
export function toCents(dollars: number): number {
  return Math.round(Number((dollars * 100).toFixed(6)));
}

const fromCents = (c: number) => c / 100;

const bad = (n: number) => !Number.isFinite(n) || n < 0;

/* ------------------------------------------------------------------ */
/* Invoice totals                                                      */
/* ------------------------------------------------------------------ */

export interface InvoiceLine {
  qty: number;
  rate: number;
}

export type DiscountType = 'pct' | 'flat';

export interface InvoiceInput {
  lines: InvoiceLine[];
  /** Sales tax rate in percent, applied after the discount. */
  taxPct: number;
  discountType: DiscountType;
  /** Percent when discountType is 'pct', dollars when 'flat'. */
  discount: number;
}

export interface InvoiceTotals {
  /** Each line's qty x rate, rounded to the cent. */
  lineAmounts: number[];
  subtotal: number;
  discount: number;
  /** Subtotal minus discount: the amount tax is charged on. */
  taxable: number;
  tax: number;
  total: number;
}

export type InvoiceOutcome = { ok: true; totals: InvoiceTotals } | { ok: false; error: string; field: string };

/**
 * Line amounts round to the cent, then sum. The discount comes off the subtotal
 * and tax is charged on what's left, the way most states tax a discounted sale.
 */
export function invoiceTotals(input: InvoiceInput): InvoiceOutcome {
  if (input.lines.length === 0) return { ok: false, error: 'Add at least one line item.', field: 'lines' };
  for (let i = 0; i < input.lines.length; i++) {
    const l = input.lines[i];
    if (bad(l.qty)) return { ok: false, error: `Line ${i + 1}: quantity can't be negative.`, field: `lines.${i}.qty` };
    if (bad(l.rate)) return { ok: false, error: `Line ${i + 1}: rate can't be negative.`, field: `lines.${i}.rate` };
  }
  if (bad(input.taxPct) || input.taxPct > 100) return { ok: false, error: 'Enter a tax rate from 0 to 100%.', field: 'taxPct' };
  if (bad(input.discount)) return { ok: false, error: "Discount can't be negative.", field: 'discount' };
  if (input.discountType === 'pct' && input.discount > 100) {
    return { ok: false, error: "A percent discount can't be more than 100%.", field: 'discount' };
  }

  const lineCents = input.lines.map((l) => toCents(l.qty * l.rate));
  const subtotal = lineCents.reduce((a, b) => a + b, 0);
  const discount = input.discountType === 'pct' ? toCents((subtotal * input.discount) / 100 / 100) : toCents(input.discount);
  if (discount > subtotal) return { ok: false, error: "The discount can't be more than the subtotal.", field: 'discount' };
  const taxable = subtotal - discount;
  const tax = toCents((taxable * input.taxPct) / 100 / 100);
  return {
    ok: true,
    totals: {
      lineAmounts: lineCents.map(fromCents),
      subtotal: fromCents(subtotal),
      discount: fromCents(discount),
      taxable: fromCents(taxable),
      tax: fromCents(tax),
      total: fromCents(taxable + tax),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Late fees                                                           */
/* ------------------------------------------------------------------ */

export type LateFeeType = 'monthly' | 'annual' | 'flat' | 'flat-monthly';

export interface LateFeeInput {
  amount: number;
  daysLate: number;
  type: LateFeeType;
  /** Percent per month, for 'monthly' and 'flat-monthly'. */
  monthlyPct: number;
  /** Percent per year, for 'annual'. */
  annualPct: number;
  /** Dollars, for 'flat' and 'flat-monthly'. */
  flat: number;
}

export interface LateFeeResult {
  fee: number;
  total: number;
  /** 30-day periods charged at the monthly rate. 0 when the type has no monthly part. */
  periods: number;
  /** Fee as a percent of the invoice. */
  pctOfInvoice: number;
  /** Stated yearly rate: monthly x 12, or the annual rate. Null for a flat fee. */
  statedAnnualPct: number | null;
  /** What the fee works out to per year for this delay. Null when nothing is late. */
  effectiveAnnualPct: number | null;
}

/** A month is a 30-day period, and a started period counts: day 31 late is 2 periods. */
export const DAYS_PER_PERIOD = 30;

export function lateFee(input: LateFeeInput): { ok: true; result: LateFeeResult } | { ok: false; error: string; field: string } {
  const { amount, daysLate, type, monthlyPct, annualPct, flat } = input;
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'Enter an invoice amount greater than 0.', field: 'amount' };
  if (!Number.isInteger(daysLate) || daysLate < 0) return { ok: false, error: 'Enter days late as a whole number, 0 or more.', field: 'days' };
  if (bad(monthlyPct)) return { ok: false, error: "Monthly rate can't be negative.", field: 'monthlyPct' };
  if (bad(annualPct)) return { ok: false, error: "Annual rate can't be negative.", field: 'annualPct' };
  if (bad(flat)) return { ok: false, error: "Flat fee can't be negative.", field: 'flat' };

  const late = daysLate > 0;
  const usesMonthly = type === 'monthly' || type === 'flat-monthly';
  const usesFlat = type === 'flat' || type === 'flat-monthly';
  const periods = usesMonthly ? ceilSafe(daysLate / DAYS_PER_PERIOD) : 0;

  let feeCents = 0;
  if (usesMonthly) feeCents += toCents((amount * monthlyPct * periods) / 100);
  if (type === 'annual') feeCents += toCents((amount * annualPct * daysLate) / 100 / 365);
  if (usesFlat && late) feeCents += toCents(flat);

  const fee = fromCents(feeCents);
  const statedAnnualPct = usesMonthly ? monthlyPct * 12 : type === 'annual' ? annualPct : null;
  return {
    ok: true,
    result: {
      fee,
      total: fromCents(toCents(amount) + feeCents),
      periods,
      pctOfInvoice: (fee / amount) * 100,
      statedAnnualPct,
      effectiveAnnualPct: late ? (fee / amount) * (365 / daysLate) * 100 : null,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Early-payment discount (2/10 net 30)                                */
/* ------------------------------------------------------------------ */

export interface EarlyPayResult {
  discount: number;
  payEarly: number;
  /** Simple annualized cost of skipping the discount, percent. */
  simpleAnnualPct: number;
  /** Compounded (effective) annual cost, percent. */
  effectiveAnnualPct: number;
  /** Days of extra credit the buyer gets by skipping the discount. */
  extraDays: number;
}

/**
 * Cost of passing up "d/x net n": you keep (100 - d)% of the bill for (n - x) more days
 * and pay d% for it. Simple: d/(100-d) x 365/(n-x). Effective: (1 + d/(100-d))^(365/(n-x)) - 1.
 */
export function earlyPay(
  amount: number,
  discountPct: number,
  discountDays: number,
  netDays: number,
): { ok: true; result: EarlyPayResult } | { ok: false; error: string; field: string } {
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, error: "Invoice amount can't be negative.", field: 'amount' };
  if (!Number.isFinite(discountPct) || discountPct < 0 || discountPct >= 100) {
    return { ok: false, error: 'Enter an early-pay discount from 0 up to, but not including, 100%.', field: 'discPct' };
  }
  if (!Number.isInteger(discountDays) || discountDays < 0) return { ok: false, error: 'Enter the discount window in whole days.', field: 'discDays' };
  if (discountDays >= netDays) {
    return { ok: false, error: 'The discount window has to end before the net due date.', field: 'discDays' };
  }
  const extraDays = netDays - discountDays;
  const rate = discountPct / (100 - discountPct);
  const discount = fromCents(toCents((amount * discountPct) / 100));
  return {
    ok: true,
    result: {
      discount,
      payEarly: fromCents(toCents(amount) - toCents(discount)),
      simpleAnnualPct: rate * (365 / extraDays) * 100,
      effectiveAnnualPct: (Math.pow(1 + rate, 365 / extraDays) - 1) * 100,
      extraDays,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Clause text for the invoice                                         */
/* ------------------------------------------------------------------ */

export type ClauseFeeType = 'none' | 'pct' | 'flat';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const pctFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });

/** "Payment is due within 30 days of the invoice date, by Thursday, December 31, 2026." */
export function termsSentence(termDays: number, due: CivilDate | null): string {
  if (termDays === 0) return 'Payment is due on receipt.';
  const by = due ? `, by ${formatWithWeekday(due)}` : '';
  return `Payment is due within ${termDays} days of the invoice date${by}.`;
}

/** The late-fee sentence printed under the totals. Empty when there's no fee. */
export function lateFeeClause(type: ClauseFeeType, value: number): string {
  if (type === 'none' || !Number.isFinite(value) || value <= 0) return '';
  if (type === 'flat') {
    return `A one-time late fee of ${money.format(value)} applies to any balance not paid by the due date.`;
  }
  return `Balances not paid by the due date are charged a late fee of ${pctFmt.format(value)}% per month (${pctFmt.format(
    value * 12,
  )}% per year) on the unpaid amount, for each month or part of a month the balance stays overdue.`;
}
