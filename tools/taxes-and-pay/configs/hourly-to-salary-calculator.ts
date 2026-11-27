import { fmt, fmtMoney, fmtMoney0, fmtUpTo } from '@/lib/format';
import { payConversions, type PayPer } from '@/lib/math/taxes-and-pay';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const PER_LABEL: Record<PayPer, string> = {
  hour: 'an hour',
  week: 'a week',
  biweek: 'every two weeks',
  semimonth: 'twice a month',
  month: 'a month',
  year: 'a year',
};

const config: SimpleConfig = {
  title: 'Hourly to salary',
  fields: [
    { kind: 'number', id: 'amount', label: 'Pay amount', prefix: '$', default: '25', rule: 'positive', max: 10_000_000 },
    {
      kind: 'select',
      id: 'per',
      label: 'That amount is per',
      default: 'hour',
      options: [
        { value: 'hour', label: 'Hour' },
        { value: 'week', label: 'Week' },
        { value: 'biweek', label: 'Two weeks (biweekly)' },
        { value: 'semimonth', label: 'Half month (semimonthly)' },
        { value: 'month', label: 'Month' },
        { value: 'year', label: 'Year (salary)' },
      ],
    },
    { kind: 'number', id: 'hours', label: 'Regular hours per week', unit: 'hr', unitSpoken: 'hours', default: '40', rule: 'positive', max: 100 },
    {
      kind: 'number',
      id: 'weeks',
      label: 'Weeks worked per year',
      unit: 'wk',
      unitSpoken: 'weeks',
      default: '50',
      rule: 'positive',
      max: 52,
      hint: 'Weeks you actually work. Paid vacation and holidays go in the next box.',
    },
    { kind: 'number', id: 'pto', label: 'Paid days off per year', unit: 'days', default: '10', rule: 'nonneg', max: 260, hint: 'Vacation, holidays and sick days you are paid for.' },
    {
      kind: 'number',
      id: 'ot',
      label: 'Overtime hours per week',
      unit: 'hr',
      unitSpoken: 'hours',
      default: '0',
      rule: 'nonneg',
      max: 60,
      hint: 'Paid at 1.5 times the hourly rate on weeks worked.',
    },
  ],
  compute: (v) => {
    const per = v.per as PayPer;
    const weeks = n(v.weeks);
    const pto = n(v.pto);
    if (weeks + pto / 5 > 52.2) return { error: 'Weeks worked plus paid days off add up to more than a year. Lower one of them.', field: 'pto' };
    const r = payConversions({ amount: n(v.amount), per, hoursPerWeek: n(v.hours), weeksWorked: weeks, ptoDays: pto, otHoursPerWeek: n(v.ot) });
    const hourlyIn = per === 'hour';
    const notes = ['Gross pay before taxes. Weekly, biweekly and monthly figures spread the year evenly, including overtime and paid time off.'];
    if (r.otHours > 0) notes.push(`Includes ${fmt(r.otHours)} overtime hours a year at 1.5x, worth ${fmtMoney0(r.otPay)}.`);
    return {
      hero: hourlyIn
        ? { label: 'Annual salary', value: fmtMoney0(r.annual), unit: '/yr' }
        : { label: 'Hourly rate', value: fmtMoney(r.rate), unit: '/hr' },
      stats: [
        hourlyIn
          ? { label: 'Hourly rate', value: fmtMoney(r.rate), sub: 'what you entered' }
          : { label: 'Annual salary', value: fmtMoney0(r.annual), sub: 'gross per year' },
        { label: 'Monthly', value: fmtMoney(r.month), sub: '12 a year', highlight: true },
        { label: 'Twice a month', value: fmtMoney(r.semimonth), sub: '24 a year' },
        { label: 'Biweekly', value: fmtMoney(r.biweek), sub: '26 a year' },
        { label: 'Weekly', value: fmtMoney(r.week), sub: '52 a year' },
        { label: 'Paid hours per year', value: fmt(r.paidHours), sub: `includes ${fmtUpTo(pto, 1)} paid days off` },
      ],
      summary: hourlyIn
        ? `${fmtMoney(r.rate)} an hour works out to ${fmtMoney0(r.annual)} a year, or ${fmtMoney(r.month)} a month before taxes.`
        : `${fmtMoney(n(v.amount))} ${PER_LABEL[per]} works out to ${fmtMoney(r.rate)} an hour over ${fmt(r.paidHours)} paid hours a year.`,
      table: {
        caption: 'Pay at every period',
        columns: ['Period', 'Gross pay'],
        rows: [
          ['Hour', fmtMoney(r.rate)],
          ['Day (hours per week ÷ 5)', fmtMoney(r.rate * (n(v.hours) / 5))],
          ['Week', fmtMoney(r.week)],
          ['Two weeks', fmtMoney(r.biweek)],
          ['Half month', fmtMoney(r.semimonth)],
          ['Month', fmtMoney(r.month)],
          ['Year', fmtMoney(r.annual)],
        ],
      },
      notes,
    };
  },
};

export default config;
