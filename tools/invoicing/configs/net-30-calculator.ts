import { fmt, fmtMoney, fmtPct } from '@/lib/format';
import {
  NET_TERMS,
  dueDate,
  earlyPay,
  formatShort,
  formatWithWeekday,
  parseISODate,
  weekdayName,
  addDays,
} from '@/lib/math/invoicing';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: 'Net 30 due date',
  fields: [
    { kind: 'text', id: 'date', label: 'Invoice date', default: '2026-12-01', maxLength: 10, hint: 'YYYY-MM-DD, like 2026-12-01.' },
    {
      kind: 'select',
      id: 'terms',
      label: 'Payment terms',
      default: '30',
      options: [...NET_TERMS.map((t) => ({ value: t.value, label: t.label })), { value: 'other', label: 'Other (enter days below)' }],
    },
    { kind: 'number', id: 'otherDays', label: 'Other term length', unit: 'days', default: '', rule: 'int-nonneg', max: 365, optionalAs: 0, hint: 'Only used when terms is Other.' },
    {
      kind: 'select',
      id: 'roll',
      label: 'Weekend due dates',
      default: 'yes',
      options: [
        { value: 'yes', label: 'Roll to Monday' },
        { value: 'no', label: 'Keep the calendar date' },
      ],
    },
    { kind: 'number', id: 'amount', label: 'Invoice amount', prefix: '$', default: '5000', rule: 'nonneg', hint: 'For the early-payment discount math.' },
    { kind: 'number', id: 'discPct', label: 'Early-pay discount', unit: '%', unitSpoken: 'percent', default: '2', rule: 'nonneg', max: 99, optionalAs: 0, hint: 'The 2 in 2/10 net 30. Use 0 if you offer none.' },
    { kind: 'number', id: 'discDays', label: 'Discount window', unit: 'days', default: '10', rule: 'int-nonneg', max: 365, optionalAs: 0, hint: 'The 10 in 2/10 net 30.' },
  ],
  compute: (v) => {
    const inv = parseISODate(String(v.date));
    if (!inv) return { error: 'Enter the invoice date as YYYY-MM-DD, like 2026-12-01.', field: 'date' };
    const other = v.terms === 'other';
    const termDays = other ? n(v.otherDays) : n(v.terms);
    if (other && termDays === 0) return { error: 'Enter the number of days for Other terms.', field: 'otherDays' };
    const roll = v.roll === 'yes';
    const d = dueDate(inv, termDays, roll);
    const termLabel = other ? `Net ${fmt(termDays)}` : NET_TERMS.find((t) => t.value === v.terms)!.label;

    const stats: { label: string; value: string; sub?: string; highlight?: boolean }[] = [
      { label: 'Day of week', value: weekdayName(d.payBy), sub: d.rolled ? `Moved from ${weekdayName(d.due)}` : undefined, highlight: true },
      { label: 'Days from invoice date', value: fmt(d.days), sub: d.rolled ? `${termLabel} plus the weekend` : termLabel },
    ];
    const notes: string[] = [];

    const discPct = n(v.discPct);
    const discDays = n(v.discDays);
    if (discPct > 0) {
      const e = earlyPay(n(v.amount), discPct, discDays, termDays);
      if (e.ok) {
        const deadline = addDays(inv, discDays);
        const r = e.result;
        stats.push(
          { label: 'Discount deadline', value: formatShort(deadline), sub: `${weekdayName(deadline)}, ${fmt(discDays)} days in` },
          { label: 'Pay early', value: fmtMoney(r.payEarly), sub: `Saves ${fmtMoney(r.discount)}` },
          { label: 'Cost of skipping it', value: fmtPct(r.simpleAnnualPct, 1), sub: 'Simple annual rate' },
          { label: 'Compounded', value: fmtPct(r.effectiveAnnualPct, 1), sub: 'Effective annual rate' },
        );
        notes.push(
          `Skipping a ${fmtPct(discPct)} discount buys ${fmt(r.extraDays)} more days of credit. That's like borrowing at ${fmtPct(r.simpleAnnualPct, 1)} a year, so a buyer with cheaper credit should pay early.`,
        );
      } else {
        notes.push('The discount window has to end before the due date, so there is no early-pay math for these terms.');
      }
    }
    notes.push(
      'Terms count calendar days, starting the day after the invoice date. Holidays are not moved, so check a due date that lands on one.',
      'Federal agencies may pay a weekend or holiday due date on the next business day without owing interest.',
    );

    const rows = NET_TERMS.map((t) => {
      const r = dueDate(inv, t.days, roll);
      return [t.label, formatWithWeekday(r.payBy), r.rolled ? `Moved from ${weekdayName(r.due)}` : '—'];
    });

    const summary = d.rolled
      ? `${termLabel} from ${formatShort(inv)} lands on ${weekdayName(d.due)}, ${formatShort(d.due)}, so payment is due ${formatWithWeekday(d.payBy)}.`
      : `An invoice dated ${formatShort(inv)} on ${termLabel} terms is due ${formatWithWeekday(d.payBy)}.`;

    return {
      hero: { label: 'Payment due', value: formatShort(d.payBy) },
      stats,
      summary,
      table: { caption: 'Due dates for common terms', columns: ['Terms', 'Due', 'Weekend roll'], rows },
      notes,
    };
  },
};

export default config;
