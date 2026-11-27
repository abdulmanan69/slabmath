import { describe, expect, it } from 'vitest';
import {
  addDays,
  dueDate,
  earlyPay,
  formatISO,
  formatWithWeekday,
  fromDayNumber,
  invoiceTotals,
  lateFee,
  lateFeeClause,
  parseISODate,
  termsSentence,
  toCents,
  toDayNumber,
  weekdayName,
  type InvoiceInput,
  type LateFeeInput,
} from './invoicing';
import { runConfig } from '../validate';
import lateFeeConfig from '../../tools/invoicing/configs/late-fee-calculator';
import net30Config from '../../tools/invoicing/configs/net-30-calculator';
import type { SimpleOutput } from '../../tools/types';

const d = (s: string) => {
  const p = parseISODate(s);
  if (!p) throw new Error(`bad test date ${s}`);
  return p;
};

function out(r: ReturnType<typeof runConfig>): SimpleOutput {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.output as SimpleOutput;
}
const stat = (o: SimpleOutput, label: string) => o.stats.find((s) => s.label === label)?.value;

/* ------------------------------------------------------------------ */

describe('dates', () => {
  it('parses YYYY-MM-DD and rejects impossible dates', () => {
    expect(parseISODate('2026-12-01')).toEqual({ y: 2026, m: 12, d: 1 });
    expect(parseISODate(' 2026-1-5 ')).toEqual({ y: 2026, m: 1, d: 5 });
    expect(parseISODate('2028-02-29')).not.toBeNull(); // leap year
    expect(parseISODate('2027-02-29')).toBeNull();
    expect(parseISODate('2026-02-30')).toBeNull();
    expect(parseISODate('2026-13-01')).toBeNull();
    expect(parseISODate('12/01/2026')).toBeNull();
    expect(parseISODate('')).toBeNull();
  });

  it('day numbers round-trip and match known weekdays', () => {
    expect(toDayNumber(d('1970-01-01'))).toBe(0);
    expect(weekdayName(d('1970-01-01'))).toBe('Thursday');
    expect(weekdayName(d('2026-11-28'))).toBe('Saturday');
    expect(weekdayName(d('2000-02-29'))).toBe('Tuesday');
    for (const n of [-1, 0, 59, 10957, 20000, 20788, 36524]) expect(toDayNumber(fromDayNumber(n))).toBe(n);
  });

  it('adds days across months, years and leap days', () => {
    expect(formatISO(addDays(d('2026-12-01'), 30))).toBe('2026-12-31');
    expect(formatISO(addDays(d('2026-12-15'), 30))).toBe('2027-01-14');
    expect(formatISO(addDays(d('2028-02-15'), 15))).toBe('2028-03-01');
    expect(formatISO(addDays(d('2027-02-15'), 15))).toBe('2027-03-02');
  });
});

describe('dueDate', () => {
  it('Net 30 from Dec 1, 2026 is Thursday, Dec 31, 2026', () => {
    const r = dueDate(d('2026-12-01'), 30, true);
    expect(formatWithWeekday(r.payBy)).toBe('Thursday, December 31, 2026');
    expect(r.rolled).toBe(false);
    expect(r.days).toBe(30);
  });

  it('rolls Saturday and Sunday due dates to Monday only when asked', () => {
    const sat = dueDate(d('2026-12-01'), 60, true); // Jan 30, 2027 is a Saturday
    expect(weekdayName(sat.due)).toBe('Saturday');
    expect(formatISO(sat.payBy)).toBe('2027-02-01');
    expect(sat.days).toBe(62);
    const sun = dueDate(d('2026-11-01'), 0, true); // Nov 1, 2026 is a Sunday
    expect(formatISO(sun.payBy)).toBe('2026-11-02');
    const kept = dueDate(d('2026-12-01'), 60, false);
    expect(formatISO(kept.payBy)).toBe('2027-01-30');
    expect(kept.rolled).toBe(false);
  });

  it('boundary: due on receipt is the invoice date', () => {
    expect(formatISO(dueDate(d('2026-12-01'), 0).due)).toBe('2026-12-01');
  });

  it('invalid: rejects negative or fractional terms', () => {
    expect(() => dueDate(d('2026-12-01'), -1)).toThrow();
    expect(() => dueDate(d('2026-12-01'), 1.5)).toThrow();
  });
});

/* ------------------------------------------------------------------ */

const inv = (extra: Partial<InvoiceInput> = {}): InvoiceInput => ({
  lines: [
    { qty: 1, rate: 1500 },
    { qty: 4, rate: 75 },
  ],
  taxPct: 0,
  discountType: 'pct',
  discount: 0,
  ...extra,
});

function totals(input: InvoiceInput) {
  const r = invoiceTotals(input);
  if (!r.ok) throw new Error(r.error);
  return r.totals;
}

describe('invoiceTotals', () => {
  it('defaults: $1,500 + 4 x $75 = $1,800', () => {
    const t = totals(inv());
    expect(t.lineAmounts).toEqual([1500, 300]);
    expect(t.subtotal).toBe(1800);
    expect(t.total).toBe(1800);
  });

  it('takes the discount off before tax: 5% off, 8% tax = $1,846.80', () => {
    const t = totals(inv({ discount: 5, taxPct: 8 }));
    expect(t.discount).toBe(90);
    expect(t.taxable).toBe(1710);
    expect(t.tax).toBe(136.8);
    expect(t.total).toBe(1846.8);
  });

  it('flat discount and cent rounding', () => {
    const t = totals({ lines: [{ qty: 3, rate: 0.1 }, { qty: 1.5, rate: 33.33 }], taxPct: 8.25, discountType: 'flat', discount: 10 });
    expect(t.lineAmounts).toEqual([0.3, 50]); // 49.995 rounds half up
    expect(t.subtotal).toBe(50.3);
    expect(t.tax).toBe(3.32); // 40.30 x 8.25% = 3.32475
    expect(t.total).toBe(43.62);
    expect(toCents(1.005)).toBe(101);
  });

  it('boundary: a 100% or full-subtotal discount leaves $0', () => {
    expect(totals(inv({ discount: 100, taxPct: 10 })).total).toBe(0);
    expect(totals(inv({ discountType: 'flat', discount: 1800 })).total).toBe(0);
    expect(totals(inv({ lines: [{ qty: 0, rate: 0 }] })).total).toBe(0);
  });

  it('invalid: negative values, too-big discounts, no lines', () => {
    expect(invoiceTotals(inv({ lines: [{ qty: -1, rate: 10 }] }))).toMatchObject({ ok: false, field: 'lines.0.qty' });
    expect(invoiceTotals(inv({ lines: [{ qty: 1, rate: Number.NaN }] }))).toMatchObject({ ok: false, field: 'lines.0.rate' });
    expect(invoiceTotals(inv({ taxPct: 101 }))).toMatchObject({ ok: false, field: 'taxPct' });
    expect(invoiceTotals(inv({ discount: 120 }))).toMatchObject({ ok: false, field: 'discount' });
    expect(invoiceTotals(inv({ discountType: 'flat', discount: 1800.01 }))).toMatchObject({ ok: false, field: 'discount' });
    expect(invoiceTotals(inv({ lines: [] }))).toMatchObject({ ok: false, field: 'lines' });
  });
});

/* ------------------------------------------------------------------ */

const fee = (extra: Partial<LateFeeInput> = {}) => {
  const r = lateFee({ amount: 2500, daysLate: 45, type: 'monthly', monthlyPct: 1.5, annualPct: 18, flat: 25, ...extra });
  if (!r.ok) throw new Error(r.error);
  return r.result;
};

describe('lateFee', () => {
  it('monthly: 45 days late is 2 started months at 1.5% = $75', () => {
    const r = fee();
    expect(r.periods).toBe(2);
    expect(r.fee).toBe(75);
    expect(r.total).toBe(2575);
    expect(r.statedAnnualPct).toBe(18);
  });

  it('annual prorated daily: 18% for 45 days on $2,500 = $55.48', () => {
    const r = fee({ type: 'annual' });
    expect(r.fee).toBe(55.48);
    expect(r.periods).toBe(0);
    expect(r.effectiveAnnualPct).toBeCloseTo(18, 2);
  });

  it('flat and flat + monthly', () => {
    expect(fee({ type: 'flat' }).fee).toBe(25);
    expect(fee({ type: 'flat' }).statedAnnualPct).toBeNull();
    expect(fee({ type: 'flat-monthly' }).fee).toBe(100);
  });

  it('boundary: 0 days late owes nothing; day 30 is 1 month, day 31 is 2', () => {
    for (const type of ['monthly', 'annual', 'flat', 'flat-monthly'] as const) {
      const r = fee({ type, daysLate: 0 });
      expect(r.fee).toBe(0);
      expect(r.effectiveAnnualPct).toBeNull();
    }
    expect(fee({ daysLate: 1 }).periods).toBe(1);
    expect(fee({ daysLate: 30 }).fee).toBe(37.5);
    expect(fee({ daysLate: 31 }).periods).toBe(2);
  });

  it('invalid: amount, days and rates', () => {
    const base: LateFeeInput = { amount: 2500, daysLate: 45, type: 'monthly', monthlyPct: 1.5, annualPct: 18, flat: 25 };
    expect(lateFee({ ...base, amount: 0 })).toMatchObject({ ok: false, field: 'amount' });
    expect(lateFee({ ...base, daysLate: -1 })).toMatchObject({ ok: false, field: 'days' });
    expect(lateFee({ ...base, daysLate: 2.5 })).toMatchObject({ ok: false, field: 'days' });
    expect(lateFee({ ...base, monthlyPct: -1 })).toMatchObject({ ok: false, field: 'monthlyPct' });
    expect(lateFee({ ...base, flat: Number.NaN })).toMatchObject({ ok: false, field: 'flat' });
  });
});

describe('earlyPay (2/10 net 30)', () => {
  it('2/10 net 30 on $5,000: pay $4,900, costs 37.2% simple, 44.6% compounded', () => {
    const r = earlyPay(5000, 2, 10, 30);
    if (!r.ok) throw new Error(r.error);
    expect(r.result.discount).toBe(100);
    expect(r.result.payEarly).toBe(4900);
    expect(r.result.extraDays).toBe(20);
    expect(r.result.simpleAnnualPct).toBeCloseTo(37.24, 2);
    expect(r.result.effectiveAnnualPct).toBeCloseTo(44.59, 2);
  });

  it('1/10 net 30 is about 18.4% simple', () => {
    const r = earlyPay(1000, 1, 10, 30);
    if (!r.ok) throw new Error(r.error);
    expect(r.result.simpleAnnualPct).toBeCloseTo(18.43, 2);
  });

  it('boundary: 0% discount costs nothing; window one day short of the due date works', () => {
    const zero = earlyPay(5000, 0, 10, 30);
    expect(zero.ok && zero.result.simpleAnnualPct).toBe(0);
    const tight = earlyPay(5000, 2, 29, 30);
    expect(tight.ok && tight.result.extraDays).toBe(1);
  });

  it('invalid: window not before the due date, 100% discount', () => {
    expect(earlyPay(5000, 2, 30, 30)).toMatchObject({ ok: false, field: 'discDays' });
    expect(earlyPay(5000, 100, 10, 30)).toMatchObject({ ok: false, field: 'discPct' });
    expect(earlyPay(-1, 2, 10, 30)).toMatchObject({ ok: false, field: 'amount' });
  });
});

describe('clause text', () => {
  it('writes the terms and late-fee sentences from the inputs', () => {
    expect(termsSentence(30, d('2026-12-31'))).toBe('Payment is due within 30 days of the invoice date, by Thursday, December 31, 2026.');
    expect(termsSentence(0, d('2026-12-01'))).toBe('Payment is due on receipt.');
    expect(termsSentence(15, null)).toBe('Payment is due within 15 days of the invoice date.');
    expect(lateFeeClause('pct', 1.5)).toContain('1.5% per month (18% per year)');
    expect(lateFeeClause('flat', 25)).toBe('A one-time late fee of $25.00 applies to any balance not paid by the due date.');
  });

  it('boundary and invalid: no clause for none, 0 or NaN', () => {
    expect(lateFeeClause('none', 1.5)).toBe('');
    expect(lateFeeClause('pct', 0)).toBe('');
    expect(lateFeeClause('flat', Number.NaN)).toBe('');
  });
});

/* ------------------------------------------------------------------ */

describe('late-fee-calculator config', () => {
  it('normal: defaults give $75 on $2,500, 45 days late', () => {
    const o = out(runConfig(lateFeeConfig));
    expect(o.hero.value).toBe('$75.00');
    expect(stat(o, 'Total due now')).toBe('$2,575.00');
    expect(o.table?.rows.length).toBe(8);
    expect(o.notes?.some((n) => n.includes('Check your state'))).toBe(true);
  });

  it('boundary: 0 days late is $0', () => {
    const o = out(runConfig(lateFeeConfig, { days: '0' }));
    expect(o.hero.value).toBe('$0.00');
    expect(stat(o, 'Works out to per year')).toBe('—');
  });

  it('flat fee type', () => {
    expect(out(runConfig(lateFeeConfig, { type: 'flat' })).hero.value).toBe('$25.00');
  });

  it('invalid: blank, negative, text and fractional inputs', () => {
    const r1 = runConfig(lateFeeConfig, { amount: '' });
    expect(!r1.ok && r1.errors.amount).toBeTruthy();
    const r2 = runConfig(lateFeeConfig, { amount: '-5' });
    expect(!r2.ok && r2.errors.amount).toBeTruthy();
    const r3 = runConfig(lateFeeConfig, { days: '1.5' });
    expect(!r3.ok && r3.errors.days).toBeTruthy();
    const r4 = runConfig(lateFeeConfig, { monthlyPct: 'abc' });
    expect(!r4.ok && r4.errors.monthlyPct).toBeTruthy();
  });
});

describe('net-30-calculator config', () => {
  it('normal: defaults are due Thursday, Dec 31, 2026 with 2/10 math', () => {
    const o = out(runConfig(net30Config));
    expect(o.hero.value).toBe('Dec 31, 2026');
    expect(stat(o, 'Day of week')).toBe('Thursday');
    expect(stat(o, 'Discount deadline')).toBe('Dec 11, 2026');
    expect(stat(o, 'Pay early')).toBe('$4,900.00');
    expect(stat(o, 'Cost of skipping it')).toBe('37.2%');
    expect(stat(o, 'Compounded')).toBe('44.6%');
    expect(o.table?.rows.length).toBe(7);
  });

  it('boundary: Net 60 lands on a Saturday and rolls to Monday', () => {
    const o = out(runConfig(net30Config, { terms: '60' }));
    expect(o.hero.value).toBe('Feb 1, 2027');
    expect(stat(o, 'Day of week')).toBe('Monday');
    const kept = out(runConfig(net30Config, { terms: '60', roll: 'no' }));
    expect(kept.hero.value).toBe('Jan 30, 2027');
  });

  it('boundary: a discount window as long as the terms gives a note, not an error', () => {
    const o = out(runConfig(net30Config, { terms: '10', discDays: '10' }));
    expect(stat(o, 'Pay early')).toBeUndefined();
    expect(o.notes?.[0]).toMatch(/window has to end before/);
  });

  it('other terms use the typed days', () => {
    expect(out(runConfig(net30Config, { terms: 'other', otherDays: '21' })).hero.value).toBe('Dec 22, 2026');
  });

  it('invalid: bad dates, missing other days, bad numbers', () => {
    for (const date of ['2026-02-30', 'Dec 1 2026', '']) {
      const r = runConfig(net30Config, { date });
      expect(!r.ok && r.errors.date, date).toBeTruthy();
    }
    const r2 = runConfig(net30Config, { terms: 'other', otherDays: '' });
    expect(!r2.ok && r2.errors.otherDays).toBeTruthy();
    const r3 = runConfig(net30Config, { discDays: '2.5' });
    expect(!r3.ok && r3.errors.discDays).toBeTruthy();
  });
});
