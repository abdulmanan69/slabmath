/**
 * Shared config for the snowball and avalanche calculators. Same inputs, same
 * engine (lib/math/debt.ts); only the target order and the comparison differ.
 * Not a tool config itself (no default export).
 */
import { fmt, fmtMoney, fmtMonths, fmtPct } from '@/lib/format';
import { aggregateSchedule, monthlyRate, simulatePayoff, targetOrder, type Debt, type Strategy } from '@/lib/math/debt';
import { ceilTo } from '@/lib/concrete';
import type { Parsed, SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

/** Default debts: chosen so snowball and avalanche pick different orders. */
export const DEFAULT_DEBTS = [
  { name: 'Store card', balance: '1100', apr: '29.99', min: '40' },
  { name: 'Personal loan', balance: '3900', apr: '13.5', min: '135' },
  { name: 'Visa', balance: '6500', apr: '22.9', min: '195' },
  { name: 'Car loan', balance: '12800', apr: '7.5', min: '320' },
];

export function readDebts(v: Parsed): Debt[] {
  const rows = (v.debts as Record<string, number | string>[]) ?? [];
  return rows.map((r, i) => ({
    name: String(r.name ?? '').trim() || `Debt ${i + 1}`,
    balance: n(r.balance),
    apr: n(r.apr),
    minPayment: n(r.min),
  }));
}

const LABEL: Record<Strategy, string> = { snowball: 'Snowball', avalanche: 'Avalanche' };

export function strategyConfig(strategy: Strategy): SimpleConfig {
  const other: Strategy = strategy === 'snowball' ? 'avalanche' : 'snowball';
  return {
    title: `Debt ${strategy} payoff`,
    fields: [
      {
        kind: 'rows',
        id: 'debts',
        label: 'Your debts',
        itemLabel: 'Debt',
        minRows: 1,
        maxRows: 12,
        hint: 'List every debt you want gone. Use the current balance, APR and required minimum from each statement.',
        default: DEFAULT_DEBTS,
        fields: [
          { kind: 'text', id: 'name', label: 'Name', default: '', maxLength: 40 },
          { kind: 'number', id: 'balance', label: 'Balance', prefix: '$', default: '', rule: 'positive', max: 10_000_000 },
          { kind: 'number', id: 'apr', label: 'APR', unit: '%', unitSpoken: 'percent', default: '', rule: 'nonneg', max: 100 },
          { kind: 'number', id: 'min', label: 'Minimum payment', prefix: '$', unit: '/mo', unitSpoken: 'per month', default: '', rule: 'positive', max: 1_000_000 },
        ],
      },
      {
        kind: 'number',
        id: 'extra',
        label: 'Extra payment each month',
        prefix: '$',
        unit: '/mo',
        unitSpoken: 'per month',
        default: '200',
        rule: 'nonneg',
        max: 1_000_000,
        optionalAs: 0,
        hint: 'On top of all the minimums. Leave 0 to see what rolling minimums alone does.',
      },
    ],
    compute: (v) => {
      const debts = readDebts(v);
      const extra = n(v.extra);
      const budget = debts.reduce((s, d) => s + d.minPayment, 0) + extra;
      const firstInterest = debts.reduce((s, d) => s + d.balance * monthlyRate(d.apr), 0);
      if (budget <= firstInterest) {
        return {
          error: `Your ${fmtMoney(budget)} a month doesn't cover the ${fmtMoney(firstInterest)} in monthly interest. Pay at least ${fmtMoney(ceilTo(firstInterest + 0.01, 0.01))} or the debt keeps growing.`,
          field: 'extra',
        };
      }
      const r = simulatePayoff(debts, strategy, extra);
      if (r.capped) {
        return { error: "At these payments the debts aren't gone in 50 years. Raise the extra payment.", field: 'extra' };
      }
      const alt = simulatePayoff(debts, other, extra);
      const bare = extra > 0 ? simulatePayoff(debts, strategy, 0) : null;

      const diff = alt.totalInterest - r.totalInterest;
      const sameOrder = targetOrder(debts, other).join('|') === targetOrder(debts, strategy).join('|');
      const altSub = sameOrder
        ? 'Same payoff order here, same result'
        : Math.abs(diff) < 0.5
          ? `${fmtMonths(alt.months)}, same interest`
          : diff > 0
            ? `${fmtMonths(alt.months)}, ${fmtMoney(diff)} more interest`
            : `${fmtMonths(alt.months)}, saves ${fmtMoney(-diff)}`;

      const stats: { label: string; value: string; sub?: string; highlight?: boolean }[] = [
        { label: 'Total interest', value: fmtMoney(r.totalInterest), sub: `${LABEL[strategy]} order`, highlight: true },
        { label: 'Total paid', value: fmtMoney(r.totalPaid), sub: 'principal plus interest' },
        {
          label: 'Monthly payment',
          value: fmtMoney(budget),
          sub: `${fmtMoney(budget - extra)} in minimums + ${fmtMoney(extra)} extra`,
        },
        { label: 'First debt gone', value: r.order[0].name, sub: `month ${fmt(r.order[0].month)}` },
        { label: `${LABEL[other]} instead`, value: `${fmtMoney(alt.totalInterest)} interest`, sub: altSub },
      ];
      if (bare) {
        stats.push(
          bare.capped
            ? { label: 'Minimums only', value: '50+ yr', sub: 'the extra payment is what ends it' }
            : {
                label: 'Minimums only',
                value: fmtMonths(bare.months),
                sub: `${fmtMoney(bare.totalInterest - r.totalInterest)} more interest without the extra ${fmtMoney(extra)}`,
              },
        );
      }

      const sched = aggregateSchedule(r.schedule, 60);
      const first = debts[r.order[0].index];
      const why =
        strategy === 'snowball'
          ? `the smallest balance at ${fmtMoney(first.balance)}`
          : `the highest rate at ${fmtPct(first.apr)}`;

      return {
        hero: { label: 'Debt-free in', value: fmtMonths(r.months) },
        stats,
        summary: `Attack ${r.order[0].name} first, ${why}. Each paid-off minimum rolls into the next debt, and you're debt-free in ${fmtMonths(r.months)} with ${fmtMoney(r.totalInterest)} in interest.`,
        notes: [
          `Payoff order: ${r.order.map((o, i) => `${i + 1}. ${o.name} (month ${fmt(o.month)})`).join(', ')}.`,
          'Assumes fixed APRs, no new charges and the same total payment every month until the last debt is gone.',
        ],
        table: {
          caption: sched.by === 'month' ? 'Payoff schedule by month' : 'Payoff schedule by year',
          columns: [sched.by === 'month' ? 'Month' : 'Year', 'Paid', 'Interest', 'Balance left', 'Paid off'],
          rows: sched.rows.map((row) => [row.label, fmtMoney(row.paid), fmtMoney(row.interest), fmtMoney(row.balance), row.paidOff.join(', ') || '—']),
        },
      };
    },
  };
}
