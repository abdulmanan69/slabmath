import { fmt, fmtMoney, fmtMonths, fmtPct } from '@/lib/format';
import { CARD_APR_2026Q3 } from '@/lib/data/debt-2026';
import { aggregateSchedule, monthlyRate, payoffFixedPayment, paymentToTheCent } from '@/lib/math/debt';
import { ceilTo } from '@/lib/concrete';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const avg = CARD_APR_2026Q3.value;

const config: SimpleConfig = {
  title: 'Credit card payoff',
  fields: [
    { kind: 'number', id: 'balance', label: 'Card balance', prefix: '$', default: '5000', rule: 'positive', max: 10_000_000 },
    {
      kind: 'number',
      id: 'apr',
      label: 'APR',
      unit: '%',
      unitSpoken: 'percent',
      default: String(avg.accountsAssessedInterestPct),
      rule: 'nonneg',
      max: 100,
      hint: `Default is the Federal Reserve's ${avg.quarter} average for cards that charged interest. Use the purchase APR on your statement.`,
    },
    {
      kind: 'select',
      id: 'mode',
      label: 'Plan by',
      default: 'payment',
      options: [
        { value: 'payment', label: 'A fixed monthly payment' },
        { value: 'months', label: 'A payoff deadline in months' },
      ],
    },
    {
      kind: 'number',
      id: 'payment',
      label: 'Monthly payment',
      prefix: '$',
      unit: '/mo',
      unitSpoken: 'per month',
      default: '200',
      rule: 'positive',
      max: 10_000_000,
      hint: 'Used when you plan by a fixed payment.',
    },
    {
      kind: 'number',
      id: 'months',
      label: 'Months to pay it off',
      unit: 'mo',
      unitSpoken: 'months',
      default: '24',
      rule: 'int-positive',
      max: 600,
      hint: 'Used when you plan by a deadline.',
    },
  ],
  compute: (v) => {
    const balance = n(v.balance);
    const apr = n(v.apr);
    const byMonths = v.mode === 'months';
    const interestNow = balance * monthlyRate(apr);

    let payment: number;
    if (byMonths) {
      payment = paymentToTheCent(balance, apr, n(v.months));
    } else {
      payment = n(v.payment);
      if (payment <= interestNow) {
        return {
          error: `${fmtMoney(payment)} a month doesn't cover the ${fmtMoney(interestNow)} in monthly interest, so the balance never shrinks. Pay at least ${fmtMoney(ceilTo(interestNow + 0.01, 0.01))}.`,
          field: 'payment',
        };
      }
    }

    const r = payoffFixedPayment(balance, apr, payment);
    if (r.capped) {
      return { error: "At that payment the card isn't paid off in 50 years. Raise the payment.", field: 'payment' };
    }
    const pay36 = paymentToTheCent(balance, apr, 36);
    const r36 = payoffFixedPayment(balance, apr, pay36);
    const sched = aggregateSchedule(r.schedule, 60);
    const share = r.totalPaid > 0 ? (r.totalInterest / r.totalPaid) * 100 : 0;

    return {
      hero: { label: 'Paid off in', value: fmtMonths(r.months) },
      stats: [
        { label: 'Total interest', value: fmtMoney(r.totalInterest), sub: `${fmtPct(share, 1)} of everything you pay`, highlight: true },
        { label: 'Total paid', value: fmtMoney(r.totalPaid), sub: `over ${fmt(r.months)} payments` },
        {
          label: byMonths ? 'Payment needed' : 'Your payment',
          value: fmtMoney(payment),
          sub: byMonths ? `to finish in ${fmt(n(v.months))} months` : 'same amount every month',
        },
        { label: 'Interest this month', value: fmtMoney(interestNow), sub: `${fmtMoney(payment - interestNow)} of the first payment hits principal` },
        { label: '36-month payoff', value: `${fmtMoney(pay36)}/mo`, sub: `${fmtMoney(r36.totalInterest)} total interest` },
      ],
      summary: `At ${fmtMoney(payment)} a month, the ${fmtMoney(balance)} balance is gone in ${fmtMonths(r.months)}. You pay ${fmtMoney(r.totalInterest)} in interest along the way.`,
      notes: [
        `Assumes no new charges and an APR that stays at ${fmtPct(apr)}. A promo rate ending or a penalty APR changes the math.`,
        'The last payment is smaller: it is only what is left.',
      ],
      table: {
        caption: sched.by === 'month' ? 'Payoff schedule by month' : 'Payoff schedule by year',
        columns: [sched.by === 'month' ? 'Month' : 'Year', 'Paid', 'Interest', 'Balance left'],
        rows: sched.rows.map((row) => [row.label, fmtMoney(row.paid), fmtMoney(row.interest), fmtMoney(row.balance)]),
      },
    };
  },
};

export default config;
