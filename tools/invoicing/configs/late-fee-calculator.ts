import { fmt, fmtMoney, fmtPct } from '@/lib/format';
import { PROMPT_PAYMENT_RATE_H2 } from '@/lib/data/invoicing-2026';
import { lateFee, type LateFeeInput, type LateFeeType } from '@/lib/math/invoicing';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const TYPE_LABEL: Record<LateFeeType, string> = {
  monthly: 'Monthly %',
  annual: 'Annual rate, prorated daily',
  flat: 'Flat fee',
  'flat-monthly': 'Flat fee plus monthly %',
};

const SCHEDULE_DAYS = [15, 30, 45, 60, 90, 120, 180, 365];

const config: SimpleConfig = {
  title: 'Late fee',
  fields: [
    { kind: 'number', id: 'amount', label: 'Invoice amount', prefix: '$', default: '2500', rule: 'positive', hint: 'The unpaid balance, not the original total if part was paid.' },
    { kind: 'number', id: 'days', label: 'Days late', unit: 'days', default: '45', rule: 'int-nonneg', max: 3650, hint: 'Days past the due date, not past the invoice date.' },
    {
      kind: 'select',
      id: 'type',
      label: 'Fee type',
      default: 'monthly',
      options: [
        { value: 'monthly', label: 'Monthly % (each 30 days or part)' },
        { value: 'annual', label: 'Annual rate, prorated daily' },
        { value: 'flat', label: 'Flat fee, one time' },
        { value: 'flat-monthly', label: 'Flat fee plus monthly %' },
      ],
    },
    { kind: 'number', id: 'monthlyPct', label: 'Monthly rate', unit: '%', unitSpoken: 'percent per month', default: '1.5', rule: 'nonneg', max: 100, hint: 'Used by Monthly % and Flat fee plus monthly %.' },
    { kind: 'number', id: 'annualPct', label: 'Annual rate', unit: '%', unitSpoken: 'percent per year', default: '18', rule: 'nonneg', max: 1000, hint: 'Used by the annual rate type only.' },
    { kind: 'number', id: 'flat', label: 'Flat fee', prefix: '$', default: '25', rule: 'nonneg', hint: 'Used by the two flat fee types.' },
  ],
  compute: (v) => {
    const type = v.type as LateFeeType;
    const input: LateFeeInput = {
      amount: n(v.amount),
      daysLate: n(v.days),
      type,
      monthlyPct: n(v.monthlyPct),
      annualPct: n(v.annualPct),
      flat: n(v.flat),
    };
    const out = lateFee(input);
    if (!out.ok) return { error: out.error, field: out.field };
    const r = out.result;
    const days = input.daysLate;

    const periods = `${fmt(r.periods)} ${r.periods === 1 ? 'month' : 'months'} × ${fmtPct(input.monthlyPct)}`;
    const how =
      type === 'monthly'
        ? periods
        : type === 'annual'
          ? `${fmt(days)} days at ${fmtPct(input.annualPct)}/yr`
          : type === 'flat'
            ? days > 0
              ? 'One-time fee'
              : 'Not late yet'
            : `${fmtMoney(days > 0 ? input.flat : 0)} + ${periods}`;

    const schedule = SCHEDULE_DAYS.map((d) => {
      const s = lateFee({ ...input, daysLate: d });
      if (!s.ok) return [fmt(d), '—', '—'];
      return [fmt(d), fmtMoney(s.result.fee), fmtMoney(s.result.total)];
    });

    const summary =
      days === 0
        ? 'Not late yet, so no fee. The fee starts the day after the due date.'
        : r.fee === 0
          ? `This fee type charges nothing with these rates. Enter the rate your contract sets.`
          : `${fmt(days)} days late, a ${fmtMoney(input.amount)} invoice owes ${fmtMoney(r.fee)} in late fees, so ${fmtMoney(r.total)} is due now.`;

    return {
      hero: { label: 'Late fee', value: fmtMoney(r.fee) },
      stats: [
        { label: 'Total due now', value: fmtMoney(r.total), highlight: true },
        { label: 'How it adds up', value: how, sub: TYPE_LABEL[type] },
        { label: 'Fee as share of invoice', value: fmtPct(r.pctOfInvoice) },
        {
          label: 'Stated yearly rate',
          value: r.statedAnnualPct === null ? 'None' : fmtPct(r.statedAnnualPct),
          sub: r.statedAnnualPct === null ? 'A flat fee has no rate' : type === 'annual' ? 'As entered' : 'Monthly rate × 12',
        },
        {
          label: 'Works out to per year',
          value: r.effectiveAnnualPct === null ? '—' : fmtPct(r.effectiveAnnualPct, 1),
          sub: 'For this many days late',
        },
      ],
      summary,
      table: { caption: 'Fee by days late', columns: ['Days late', 'Late fee', 'Total due'], rows: schedule },
      notes: [
        "State caps on late fees and interest vary, and some states treat a flat fee differently from interest. Check your state's rule and put the same fee in your contract.",
        'A fee that first appears on an overdue invoice is hard to collect. Agree on it in writing before the work starts.',
        `Federal agencies that pay late owe Prompt Payment Act interest instead: ${fmtPct(PROMPT_PAYMENT_RATE_H2.value)} a year for July 1 to December 31, ${PROMPT_PAYMENT_RATE_H2.year}.`,
        'Estimate, not legal advice.',
      ],
    };
  },
};

export default config;
