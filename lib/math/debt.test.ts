import { describe, expect, it } from 'vitest';
import {
  aggregateSchedule,
  amortizedPayment,
  ibrMonthlyPayment,
  MONTH_CAP,
  monthlyRate,
  payoffFixedPayment,
  paymentToTheCent,
  povertyGuideline,
  rapBasePayment,
  rapMonthlyPayment,
  simulatePayoff,
  simulateRap,
  targetOrder,
  tieredStandardYears,
  type Debt,
} from './debt';
import { IBR_RULES, POVERTY_GUIDELINES, RAP_BASE_PAYMENT, RAP_RULES, TIERED_STANDARD } from '../data/debt-2026';
import { runConfig } from '../validate';
import snowball from '../../tools/debt/configs/debt-snowball-calculator';
import avalanche from '../../tools/debt/configs/debt-avalanche-calculator';
import creditCard from '../../tools/debt/configs/credit-card-payoff-calculator';
import studentLoan from '../../tools/debt/configs/student-loan-repayment-calculator';
import { DEFAULT_DEBTS } from '../../tools/debt/configs/_strategy';
import type { SimpleOutput } from '../../tools/types';

const out = (r: ReturnType<typeof runConfig>) => {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.output as SimpleOutput;
};
const stat = (o: SimpleOutput, label: string) => o.stats.find((s) => s.label === label)!;

const DEBTS: Debt[] = DEFAULT_DEBTS.map((d) => ({ name: d.name, balance: +d.balance, apr: +d.apr, minPayment: +d.min }));

describe('amortization primitives', () => {
  it('monthly rate is APR / 12', () => {
    expect(monthlyRate(24)).toBeCloseTo(0.02, 10);
    expect(monthlyRate(0)).toBe(0);
  });

  it('$10,000 at 6% over 120 months is $111.02', () => {
    expect(amortizedPayment(10000, 6, 120)).toBeCloseTo(111.02, 2);
  });

  it('0% APR splits the balance evenly; zero balance needs no payment', () => {
    expect(amortizedPayment(1200, 0, 12)).toBe(100);
    expect(amortizedPayment(0, 6, 12)).toBe(0);
  });

  it('rejects a zero-month term', () => {
    expect(() => amortizedPayment(1000, 5, 0)).toThrow();
  });

  it('payment rounded up to the cent still finishes on time', () => {
    const p = paymentToTheCent(35000, 6.52, 120);
    expect(p).toBe(397.78);
    expect(payoffFixedPayment(35000, 6.52, p).months).toBe(120);
  });
});

describe('simulatePayoff', () => {
  it('a single debt at its amortized payment ends in exactly that many months', () => {
    const p = paymentToTheCent(10000, 6, 120);
    const r = payoffFixedPayment(10000, 6, p);
    expect(r.months).toBe(120);
    expect(r.totalPaid).toBeCloseTo(r.totalInterest + 10000, 6);
    expect(r.capped).toBe(false);
  });

  it('snowball targets the smallest balance, avalanche the highest APR', () => {
    expect(targetOrder(DEBTS, 'snowball').map((i) => DEBTS[i].name)).toEqual(['Store card', 'Personal loan', 'Visa', 'Car loan']);
    expect(targetOrder(DEBTS, 'avalanche').map((i) => DEBTS[i].name)).toEqual(['Store card', 'Visa', 'Personal loan', 'Car loan']);
  });

  it('default debts: avalanche pays less interest than snowball; both pay every dollar of principal', () => {
    const s = simulatePayoff(DEBTS, 'snowball', 200);
    const a = simulatePayoff(DEBTS, 'avalanche', 200);
    const principal = DEBTS.reduce((t, d) => t + d.balance, 0);
    expect(a.totalInterest).toBeLessThan(s.totalInterest);
    expect(s.totalInterest).toBeCloseTo(4458.9, 1);
    expect(a.totalInterest).toBeCloseTo(4182.45, 1);
    expect(s.totalPaid - s.totalInterest).toBeCloseTo(principal, 6);
    expect(s.order.map((o) => o.name)).toEqual(['Store card', 'Personal loan', 'Visa', 'Car loan']);
    expect(a.order.map((o) => o.name)).toEqual(['Store card', 'Visa', 'Personal loan', 'Car loan']);
    expect(s.months).toBe(33);
  });

  it('minimums roll over: the full budget goes out every month but the last', () => {
    const s = simulatePayoff(DEBTS, 'snowball', 200);
    for (const m of s.schedule.slice(0, -1)) expect(m.paid).toBeCloseTo(890, 6);
    expect(s.schedule[s.schedule.length - 1].paid).toBeLessThanOrEqual(890);
  });

  it('boundary: a payment equal to the interest never pays off and stops at the 600-month cap', () => {
    const r = payoffFixedPayment(1000, 12, 10);
    expect(r.capped).toBe(true);
    expect(r.months).toBe(MONTH_CAP);
  });

  it('boundary: a payment larger than the balance pays it off in month one', () => {
    const r = payoffFixedPayment(500, 20, 5000);
    expect(r.months).toBe(1);
    expect(r.totalInterest).toBeCloseTo(500 * monthlyRate(20), 6);
  });
});

describe('aggregateSchedule', () => {
  it('keeps monthly rows up to 60 and switches to yearly rows past that', () => {
    const short = payoffFixedPayment(5000, 22.36, 200);
    expect(aggregateSchedule(short.schedule).by).toBe('month');
    const long = payoffFixedPayment(35000, 6.52, paymentToTheCent(35000, 6.52, 300));
    const agg = aggregateSchedule(long.schedule);
    expect(agg.by).toBe('year');
    expect(agg.rows).toHaveLength(25);
    expect(agg.rows.length).toBeLessThanOrEqual(60);
    expect(agg.rows.reduce((s, r) => s + r.interest, 0)).toBeCloseTo(long.totalInterest, 6);
  });
});

describe('2026 poverty guidelines', () => {
  const t = POVERTY_GUIDELINES.value;
  it('matches the HHS 2026 table', () => {
    expect(povertyGuideline(t, 'contiguous', 1)).toBe(15960);
    expect(povertyGuideline(t, 'contiguous', 4)).toBe(33000);
    expect(povertyGuideline(t, 'contiguous', 8)).toBe(55720);
    expect(povertyGuideline(t, 'alaska', 8)).toBe(69650);
    expect(povertyGuideline(t, 'hawaii', 2)).toBe(24890);
  });
});

describe('Repayment Assistance Plan', () => {
  const base = RAP_BASE_PAYMENT.value;
  const rules = RAP_RULES.value;
  it('base payment brackets', () => {
    expect(rapBasePayment(10000, base)).toBe(120);
    expect(rapBasePayment(10001, base)).toBeCloseTo(100.01, 6);
    expect(rapBasePayment(50000, base)).toBe(2000);
    expect(rapBasePayment(50001, base)).toBeCloseTo(2500.05, 6);
    expect(rapBasePayment(100000, base)).toBe(9000);
    expect(rapBasePayment(100001, base)).toBeCloseTo(10000.1, 6);
  });

  it('monthly: base / 12, minus $50 a dependent, never under $10', () => {
    expect(rapMonthlyPayment(55000, 0, base, rules)).toBeCloseTo(229.17, 2);
    expect(rapMonthlyPayment(55000, 2, base, rules)).toBeCloseTo(129.17, 2);
    expect(rapMonthlyPayment(0, 0, base, rules)).toBe(10);
    expect(rapMonthlyPayment(25000, 1, base, rules)).toBe(10);
  });

  it('principal match tops a payment up to $50 of principal', () => {
    // $12,000 at 8%: $80 interest. A $100 payment puts $20 on principal; the match adds $30.
    const r = simulateRap(12000, 8, 100, rules);
    expect(r.firstMonth.toPrincipal).toBeCloseTo(20, 6);
    expect(r.firstMonth.match).toBeCloseTo(30, 6);
    expect(r.firstMonth.waived).toBe(0);
  });

  it('unpaid interest is waived, and the balance is canceled after 360 payments', () => {
    const r = simulateRap(35000, 6.52, 10, rules);
    expect(r.firstMonth.waived).toBeCloseTo(35000 * monthlyRate(6.52) - 10, 6);
    expect(r.firstMonth.match).toBe(10);
    expect(r.months).toBe(360);
    expect(r.paidOff).toBe(false);
    expect(r.forgiven).toBeCloseTo(35000 - 3600, 6);
  });
});

describe('IBR and Tiered Standard', () => {
  it('IBR is 10% of AGI over 150% of poverty, capped at the 10-year payment', () => {
    expect(ibrMonthlyPayment(55000, 15960, IBR_RULES.value.pctNew, 397.78)).toBeCloseTo(258.83, 2);
    expect(ibrMonthlyPayment(20000, 15960, 10, 397.78)).toBe(0);
    expect(ibrMonthlyPayment(200000, 15960, 15, 397.78)).toBe(397.78);
  });

  it('Tiered Standard term by balance', () => {
    const t = TIERED_STANDARD.value;
    expect(tieredStandardYears(24999, t)).toBe(10);
    expect(tieredStandardYears(25000, t)).toBe(15);
    expect(tieredStandardYears(50000, t)).toBe(20);
    expect(tieredStandardYears(99999, t)).toBe(20);
    expect(tieredStandardYears(100000, t)).toBe(25);
  });
});

/* ---------------- configs ---------------- */

describe('debt snowball / avalanche configs', () => {
  it('normal: defaults return the payoff, the order and the comparison', () => {
    const s = out(runConfig(snowball));
    expect(s.hero.value).toBe('2 yr 9 mo');
    expect(stat(s, 'Total interest').value).toBe('$4,458.90');
    expect(stat(s, 'Avalanche instead').sub).toContain('saves $276.45');
    expect(s.notes?.[0]).toContain('1. Store card');
    expect(s.table!.rows.length).toBe(33);
    const a = out(runConfig(avalanche));
    expect(stat(a, 'Total interest').value).toBe('$4,182.45');
    expect(stat(a, 'Snowball instead').sub).toContain('$276.45 more interest');
  });

  it('boundary: one debt, no extra; same order so the comparison says so', () => {
    const r = out(runConfig(snowball, { debts: [{ name: '', balance: '1000', apr: '0', min: '100' }], extra: '' }));
    expect(r.hero.value).toBe('10 mo');
    expect(stat(r, 'Total interest').value).toBe('$0.00');
    expect(stat(r, 'First debt gone').value).toBe('Debt 1');
    expect(stat(r, 'Avalanche instead').sub).toMatch(/Same payoff order/);
  });

  it('boundary: a long payoff aggregates the schedule by year', () => {
    const r = out(runConfig(avalanche, { debts: [{ name: 'Card', balance: '20000', apr: '20', min: '340' }], extra: '0' }));
    expect(r.table!.caption).toMatch(/by year/);
    expect(r.table!.rows.length).toBeLessThanOrEqual(60);
  });

  it('invalid: field errors and the interest check', () => {
    const bad = runConfig(snowball, { debts: [{ name: 'A', balance: '-5', apr: '20', min: '50' }] });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors['debts.0.balance']).toBeDefined();
    const none = runConfig(avalanche, { debts: [] });
    expect(none.ok).toBe(false);
    if (!none.ok) expect(none.errors.debts).toBeDefined();
    const short = runConfig(snowball, { debts: [{ name: 'A', balance: '10000', apr: '24', min: '150' }], extra: '0' });
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.errors.extra).toMatch(/doesn't cover/);
  });
});

describe('credit card payoff config', () => {
  it('normal: $5,000 at 22.36% and $200 a month', () => {
    const r = out(runConfig(creditCard));
    expect(r.hero.value).toBe('2 yr 10 mo');
    expect(stat(r, 'Total interest').value).toBe('$1,792.96');
    expect(stat(r, 'Interest this month').value).toBe('$93.17');
  });

  it('normal: target months returns the payment needed', () => {
    const r = out(runConfig(creditCard, { mode: 'months', months: '24' }));
    expect(stat(r, 'Payment needed').value).toBe('$260.29');
    expect(r.hero.value).toBe('2 yr');
  });

  it('boundary: one month means balance plus one month of interest; 0% APR has no interest', () => {
    const r = out(runConfig(creditCard, { mode: 'months', months: '1', balance: '1000', apr: '12' }));
    expect(stat(r, 'Payment needed').value).toBe('$1,010.00');
    const z = out(runConfig(creditCard, { apr: '0', payment: '500', balance: '5000' }));
    expect(z.hero.value).toBe('10 mo');
    expect(stat(z, 'Total interest').value).toBe('$0.00');
  });

  it('invalid: a payment that does not cover the interest is an error on the payment field', () => {
    const r = runConfig(creditCard, { payment: '90' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.payment).toMatch(/doesn't cover the \$93\.17/);
    const equal = runConfig(creditCard, { balance: '10000', apr: '24', payment: '200' });
    expect(equal.ok).toBe(false);
    if (!equal.ok) expect(equal.errors.payment).toMatch(/doesn't cover the \$200\.00/);
    const months = runConfig(creditCard, { mode: 'months', months: '2.5' });
    expect(months.ok).toBe(false);
    if (!months.ok) expect(months.errors.months).toBeDefined();
  });
});

describe('student loan repayment config', () => {
  it('normal: defaults show the 10-year baseline, RAP and IBR', () => {
    const r = out(runConfig(studentLoan));
    expect(r.hero.label).toBe('10-year standard payment');
    expect(r.hero.value).toBe('$397.78');
    expect(stat(r, 'RAP payment').value).toBe('$229.17/mo');
    expect(stat(r, 'IBR payment').value).toBe('$258.83/mo');
    expect(stat(r, 'Poverty guideline used').value).toBe('$15,960');
    expect(r.table!.rows.map((x) => x[0])).toEqual(['Standard, 10-year', 'RAP (flat income)', 'IBR']);
  });

  it('normal: loans made on or after July 1, 2026 get Tiered Standard instead of IBR', () => {
    const r = out(runConfig(studentLoan, { borrowed: 'new' }));
    expect(stat(r, 'Tiered Standard').sub).toContain('15-year');
    expect(r.stats.find((s) => s.label === 'IBR payment')).toBeUndefined();
  });

  it('boundary: AGI of $10,000 pays the $10 RAP minimum; pre-2014 IBR uses 15%', () => {
    const r = out(runConfig(studentLoan, { agi: '10000' }));
    expect(stat(r, 'RAP payment').value).toBe('$10.00/mo');
    expect(stat(r, 'RAP payment').sub).toMatch(/minimum/);
    const old = out(runConfig(studentLoan, { borrowed: 'pre2014' }));
    expect(stat(old, 'IBR payment').value).toBe('$388.25/mo');
    const rich = out(runConfig(studentLoan, { agi: '250000' }));
    expect(stat(rich, 'IBR payment').sub).toMatch(/capped/);
  });

  it('boundary: family size raises the IBR poverty line', () => {
    const r = out(runConfig(studentLoan, { married: 'yes', dependents: '2' }));
    expect(stat(r, 'Poverty guideline used').value).toBe('$33,000');
    expect(stat(r, 'RAP payment').value).toBe('$129.17/mo');
  });

  it('invalid: negative income, fractional dependents and a blank balance', () => {
    const r = runConfig(studentLoan, { agi: '-1', dependents: '1.5', balance: '' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.agi).toBeDefined();
      expect(r.errors.dependents).toBeDefined();
      expect(r.errors.balance).toBeDefined();
    }
  });
});
