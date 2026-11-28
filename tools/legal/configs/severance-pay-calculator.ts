import { fmt, fmtMoney, fmtMoney0, fmtUpTo } from '@/lib/format';
import { severance, type PartialYears } from '@/lib/math/severance';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: 'Severance pay',
  fields: [
    { kind: 'number', id: 'pay', label: 'Annual base pay', prefix: '$', default: '72,000', rule: 'positive', hint: 'Salary before taxes. Hourly? Multiply your rate by 2,080.' },
    { kind: 'number', id: 'years', label: 'Years of service', unit: 'yr', unitSpoken: 'years', default: '6.5', rule: 'nonneg', max: 60 },
    { kind: 'number', id: 'wpy', label: 'Weeks of pay per year of service', unit: 'wk', unitSpoken: 'weeks', default: '2', rule: 'nonneg', max: 52, hint: 'From your policy or offer letter. One or two weeks is common.' },
    {
      kind: 'select',
      id: 'partial',
      label: 'Partial years',
      default: 'down',
      options: [
        { value: 'down', label: 'Count completed years only' },
        { value: 'prorate', label: 'Prorate partial years' },
        { value: 'up', label: 'Round up to the next year' },
      ],
    },
    { kind: 'number', id: 'min', label: 'Minimum weeks', unit: 'wk', unitSpoken: 'weeks', default: '4', rule: 'nonneg', max: 260 },
    { kind: 'number', id: 'max', label: 'Maximum weeks', unit: 'wk', unitSpoken: 'weeks', default: '26', rule: 'nonneg', max: 260, hint: 'Enter 0 if the policy has no cap.' },
    { kind: 'number', id: 'pto', label: 'Unused PTO paid out', unit: 'hr', unitSpoken: 'hours', default: '40', rule: 'nonneg', max: 4000 },
    { kind: 'number', id: 'bmonths', label: 'Months of benefits continuation', unit: 'mo', unitSpoken: 'months', default: '3', rule: 'nonneg', max: 36 },
    { kind: 'number', id: 'bcost', label: 'Employer-paid premium per month', prefix: '$', default: '650', rule: 'nonneg', hint: 'What the company pays toward your health coverage each month.' },
    { kind: 'number', id: 'ytd', label: 'Wages already paid this year', prefix: '$', default: '60,000', rule: 'nonneg', hint: 'By this employer. Sets the Social Security cap and extra Medicare tax.' },
    { kind: 'number', id: 'state', label: 'State withholding rate', unit: '%', unitSpoken: 'percent', default: '0', rule: 'nonneg', max: 15, hint: 'Your state’s rate on bonus-type pay, if it has one. 0 to skip.' },
  ],
  compute: (v) => {
    const r = severance({
      annualPay: n(v.pay),
      years: n(v.years),
      weeksPerYear: n(v.wpy),
      partial: v.partial as PartialYears,
      minWeeks: n(v.min),
      maxWeeks: n(v.max),
      ptoHours: n(v.pto),
      benefitMonths: n(v.bmonths),
      benefitMonthly: n(v.bcost),
      ytdWages: n(v.ytd),
      stateRatePct: n(v.state),
    });
    if ('error' in r) return { error: r.error, field: 'max' };
    const w = r.withholding;
    const weeksNote =
      r.limitedBy === 'max'
        ? `The formula gives ${fmtUpTo(r.formulaWeeks, 2)} weeks, so the ${fmtUpTo(r.weeks, 2)}-week cap applies.`
        : r.limitedBy === 'min'
          ? `The formula gives ${fmtUpTo(r.formulaWeeks, 2)} weeks, so the ${fmtUpTo(r.weeks, 2)}-week minimum applies.`
          : `${fmtUpTo(r.creditedYears, 2)} credited years at ${fmtUpTo(n(v.wpy), 2)} weeks each.`;
    return {
      hero: { label: 'Severance pay', value: fmtMoney0(r.severancePay) },
      stats: [
        { label: 'Weeks of pay', value: fmtUpTo(r.weeks, 2), sub: `${fmtMoney(r.weeklyPay)} a week` },
        { label: 'PTO payout', value: fmtMoney0(r.ptoPay), sub: `${fmt(n(v.pto))} hr at ${fmtMoney(r.hourlyPay)}` },
        { label: 'Benefits continuation', value: fmtMoney0(r.benefitsValue), sub: 'value, not cash' },
        { label: 'Total package', value: fmtMoney0(r.packageValue), sub: 'cash plus benefits', highlight: true },
        { label: 'Estimated withholding', value: fmtMoney0(w.total), sub: 'federal, FICA and state' },
        { label: 'Cash after withholding', value: fmtMoney0(r.netCash), sub: 'severance plus PTO', highlight: true },
      ],
      summary: `${weeksNote} Severance plus PTO is ${fmtMoney0(r.cashTotal)} in cash, about ${fmtMoney0(r.netCash)} after withholding.`,
      table: {
        caption: 'Withholding breakdown',
        columns: ['Item', 'Rate', 'Amount'],
        rows: [
          ['Federal income tax', r.cashTotal > 1_000_000 ? '22% / 37% over $1M' : '22% flat', fmtMoney(w.federal)],
          ['Social Security', '6.2% up to $184,500', fmtMoney(w.socialSecurity)],
          ['Medicare', '1.45%', fmtMoney(w.medicare)],
          ['Additional Medicare', '0.9% over $200,000', fmtMoney(w.additionalMedicare)],
          ['State', `${fmtUpTo(n(v.state), 2)}%`, fmtMoney(w.state)],
          ['Total withheld', '', fmtMoney(w.total)],
        ],
      },
      notes: [
        'Estimate, not legal or tax advice. Your plan document or agreement controls.',
        'Federal withholding uses the 2026 IRS flat 22% rate for supplemental wages, which needs income tax withheld from your regular pay this year or last. It assumes no other bonus-type pay this year.',
        'Withholding isn’t your final tax. Your return settles it.',
      ],
    };
  },
};

export default config;
