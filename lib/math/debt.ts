/**
 * Debt payoff math: amortization, multi-debt snowball/avalanche simulation,
 * single-balance payoff, and federal student loan plan payments (RAP, IBR,
 * Tiered Standard). Pure functions, no dates, no I/O.
 */
import { ceilTo } from '../concrete';

/** Simulations stop here: 50 years. */
export const MONTH_CAP = 600;

/** Monthly periodic rate from an APR in percent: 24 -> 0.02. */
export function monthlyRate(aprPct: number): number {
  return aprPct / 100 / 12;
}

/** Level payment that pays `principal` to zero in `months` at `aprPct`. */
export function amortizedPayment(principal: number, aprPct: number, months: number): number {
  if (principal <= 0) return 0;
  if (months <= 0) throw new Error('months must be > 0');
  const r = monthlyRate(aprPct);
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

/** A payment the borrower can actually make: rounded up to the cent, so the term is met. */
export function paymentToTheCent(principal: number, aprPct: number, months: number): number {
  return ceilTo(amortizedPayment(principal, aprPct, months), 0.01);
}

/* ---------------- Multi-debt payoff ---------------- */

export interface Debt {
  name: string;
  balance: number;
  /** APR in percent. */
  apr: number;
  minPayment: number;
}

export type Strategy = 'snowball' | 'avalanche';

export interface MonthRow {
  month: number;
  paid: number;
  interest: number;
  /** Total balance left at the end of the month. */
  balance: number;
  /** Debts that hit zero this month. */
  paidOff: string[];
}

export interface PayoffResult {
  /** Months until every balance is zero (MONTH_CAP if capped). */
  months: number;
  totalInterest: number;
  totalPaid: number;
  /** Payoff order with the month each debt hit zero. */
  order: { name: string; month: number; index: number }[];
  schedule: MonthRow[];
  /** True when MONTH_CAP was hit with money still owed. */
  capped: boolean;
  /** Sum of minimums plus extra: what goes out every month until the end. */
  monthlyBudget: number;
}

const CENT = 0.005;

/** Order the debts get targeted. Snowball: smallest balance first. Avalanche: highest APR first. */
export function targetOrder(debts: Debt[], strategy: Strategy): number[] {
  const idx = debts.map((_, i) => i);
  return idx.sort((a, b) => {
    const A = debts[a];
    const B = debts[b];
    if (strategy === 'snowball') return A.balance - B.balance || B.apr - A.apr || a - b;
    return B.apr - A.apr || A.balance - B.balance || a - b;
  });
}

/**
 * Month-by-month payoff. Every month: interest accrues on each balance, each debt
 * gets its minimum (or what's left of it), and the rest of the fixed budget
 * (minimums + extra) goes to the target debt. A paid-off debt's minimum rolls to
 * the next target, so the monthly outlay never drops until the last debt is gone.
 */
export function simulatePayoff(debts: Debt[], strategy: Strategy, extra: number, cap = MONTH_CAP): PayoffResult {
  const bal = debts.map((d) => Math.max(0, d.balance));
  const budget = debts.reduce((s, d) => s + d.minPayment, 0) + Math.max(0, extra);
  const order = targetOrder(debts, strategy);
  const paidOrder: PayoffResult['order'] = [];
  const schedule: MonthRow[] = [];
  const done = bal.map((b) => b <= CENT);
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;

  while (bal.some((b) => b > CENT) && month < cap) {
    month++;
    let interest = 0;
    for (let i = 0; i < bal.length; i++) {
      if (bal[i] <= CENT) continue;
      const int = bal[i] * monthlyRate(debts[i].apr);
      bal[i] += int;
      interest += int;
    }
    let left = budget;
    for (let i = 0; i < bal.length; i++) {
      if (bal[i] <= CENT) continue;
      const pay = Math.min(debts[i].minPayment, bal[i], left);
      bal[i] -= pay;
      left -= pay;
    }
    for (const i of order) {
      if (left <= 0) break;
      if (bal[i] <= CENT) continue;
      const pay = Math.min(bal[i], left);
      bal[i] -= pay;
      left -= pay;
    }
    const paid = budget - left;
    const paidOff: string[] = [];
    for (const i of order) {
      if (!done[i] && bal[i] <= CENT) {
        done[i] = true;
        bal[i] = 0;
        paidOff.push(debts[i].name);
        paidOrder.push({ name: debts[i].name, month, index: i });
      }
    }
    totalInterest += interest;
    totalPaid += paid;
    schedule.push({ month, paid, interest, balance: bal.reduce((s, b) => s + b, 0), paidOff });
  }

  return {
    months: month,
    totalInterest,
    totalPaid,
    order: paidOrder,
    schedule,
    capped: bal.some((b) => b > CENT),
    monthlyBudget: budget,
  };
}

/** Single balance, fixed payment. Same engine as the multi-debt case. */
export function payoffFixedPayment(balance: number, aprPct: number, payment: number, cap = MONTH_CAP): PayoffResult {
  return simulatePayoff([{ name: 'Balance', balance, apr: aprPct, minPayment: payment }], 'avalanche', 0, cap);
}

export interface ScheduleRow {
  label: string;
  paid: number;
  interest: number;
  balance: number;
  paidOff: string[];
}

/** Monthly rows when the schedule fits in `maxRows`, otherwise one row per year. */
export function aggregateSchedule(schedule: MonthRow[], maxRows = 60): { by: 'month' | 'year'; rows: ScheduleRow[] } {
  if (schedule.length <= maxRows) {
    return {
      by: 'month',
      rows: schedule.map((m) => ({ label: String(m.month), paid: m.paid, interest: m.interest, balance: m.balance, paidOff: m.paidOff })),
    };
  }
  const rows: ScheduleRow[] = [];
  for (let i = 0; i < schedule.length; i += 12) {
    const chunk = schedule.slice(i, i + 12);
    rows.push({
      label: String(i / 12 + 1),
      paid: chunk.reduce((s, m) => s + m.paid, 0),
      interest: chunk.reduce((s, m) => s + m.interest, 0),
      balance: chunk[chunk.length - 1].balance,
      paidOff: chunk.flatMap((m) => m.paidOff),
    });
  }
  return { by: 'year', rows };
}

/* ---------------- Federal student loans ---------------- */

export type PovertyRegion = 'contiguous' | 'alaska' | 'hawaii';
export type PovertyTable = Record<PovertyRegion, { base: number; perPerson: number }>;

/** HHS poverty guideline for a household size, in annual dollars. */
export function povertyGuideline(table: PovertyTable, region: PovertyRegion, familySize: number): number {
  const t = table[region];
  const n = Math.max(1, Math.floor(familySize));
  return t.base + t.perPerson * (n - 1);
}

export interface RapBase {
  floorAgi: number;
  floorAnnual: number;
  brackets: { upTo: number; pct: number }[];
}

/** RAP applicable base payment (annual dollars) for an AGI. */
export function rapBasePayment(agi: number, base: RapBase): number {
  if (agi <= base.floorAgi) return base.floorAnnual;
  const b = base.brackets.find((x) => agi <= x.upTo) ?? base.brackets[base.brackets.length - 1];
  return (agi * b.pct) / 100;
}

/** RAP bracket percent for display (0 for the $120 floor). */
export function rapPercent(agi: number, base: RapBase): number {
  if (agi <= base.floorAgi) return 0;
  return (base.brackets.find((x) => agi <= x.upTo) ?? base.brackets[base.brackets.length - 1]).pct;
}

/** RAP monthly payment before the final-payment rule: base/12 minus $50 per dependent, never under $10. */
export function rapMonthlyPayment(agi: number, dependents: number, base: RapBase, rules: { dependentReductionMonthly: number; minimumMonthly: number }): number {
  const raw = rapBasePayment(agi, base) / 12 - rules.dependentReductionMonthly * Math.max(0, dependents);
  return Math.max(rules.minimumMonthly, raw);
}

export interface RapProjection {
  months: number;
  paidByYou: number;
  interestWaived: number;
  principalMatched: number;
  /** Balance canceled after the last qualifying payment (0 if paid off first). */
  forgiven: number;
  paidOff: boolean;
  firstMonth: { interest: number; toInterest: number; toPrincipal: number; waived: number; match: number };
}

/**
 * RAP at a flat payment: each month interest accrues, the payment covers interest
 * then principal, unpaid interest is not charged, and if principal fell by less than
 * $50 the government reduces principal by min($50, payment) minus the principal paid.
 * Stops at a zero balance or after `paymentsToCancel` payments.
 */
export function simulateRap(
  balance: number,
  aprPct: number,
  payment: number,
  rules: { principalMatchMonthly: number; paymentsToCancel: number },
): RapProjection {
  const r = monthlyRate(aprPct);
  let bal = balance;
  let months = 0;
  let paidByYou = 0;
  let interestWaived = 0;
  let principalMatched = 0;
  let first: RapProjection['firstMonth'] | null = null;
  while (bal > CENT && months < rules.paymentsToCancel) {
    months++;
    const interest = bal * r;
    const pay = Math.min(payment, bal + interest);
    const toInterest = Math.min(pay, interest);
    const waived = interest - toInterest;
    const toPrincipal = pay - toInterest;
    let match = 0;
    if (toPrincipal < rules.principalMatchMonthly) {
      match = Math.max(0, Math.min(rules.principalMatchMonthly, pay) - toPrincipal);
      match = Math.min(match, bal - toPrincipal);
    }
    bal = Math.max(0, bal - toPrincipal - match);
    paidByYou += pay;
    interestWaived += waived;
    principalMatched += match;
    if (!first) first = { interest, toInterest, toPrincipal, waived, match };
  }
  const paidOff = bal <= CENT;
  return {
    months,
    paidByYou,
    interestWaived,
    principalMatched,
    forgiven: paidOff ? 0 : bal,
    paidOff,
    firstMonth: first ?? { interest: 0, toInterest: 0, toPrincipal: 0, waived: 0, match: 0 },
  };
}

/** IBR monthly payment: pct of AGI over 150% of poverty, divided by 12, capped at the 10-year standard payment. */
export function ibrMonthlyPayment(agi: number, poverty: number, pct: number, standardPayment: number, povertyMultiple = 1.5): number {
  const raw = (Math.max(0, agi - povertyMultiple * poverty) * pct) / 100 / 12;
  return Math.min(raw, standardPayment);
}

/** Tiered Standard term in years for a total principal. */
export function tieredStandardYears(principal: number, tiers: { under: number; years: number }[]): number {
  return (tiers.find((t) => principal < t.under) ?? tiers[tiers.length - 1]).years;
}
