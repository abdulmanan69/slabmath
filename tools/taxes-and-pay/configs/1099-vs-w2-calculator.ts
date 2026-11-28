import { fmt, fmtMoney, fmtMoney0, fmtUpTo } from '@/lib/format';
import { QBI_2026 } from '@/lib/data/tax-2026-federal';
import { FILING_STATUS_OPTIONS, type FilingStatus } from '@/lib/math/tax-core';
import { contractorRateToMatch } from '@/lib/math/contractor';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: '1099 vs W-2',
  fields: [
    { kind: 'number', id: 'salary', label: 'W-2 salary offer per year', prefix: '$', default: '90000', rule: 'positive', max: 5_000_000 },
    {
      kind: 'number',
      id: 'benefits',
      label: 'Employer-paid benefits per year',
      prefix: '$',
      default: '9000',
      rule: 'nonneg',
      hint: 'The employer share of health premiums, the 401(k) match and other perks. Leave PTO out; it goes below.',
    },
    { kind: 'number', id: 'pto', label: 'Paid days off (vacation plus holidays)', unit: 'days', default: '20', rule: 'int-nonneg', max: 200 },
    { kind: 'number', id: 'hours', label: 'Hours per week', unit: 'hr', unitSpoken: 'hours', default: '40', rule: 'positive', max: 100 },
    {
      kind: 'number',
      id: 'expenses',
      label: 'Business expenses as a contractor per year',
      prefix: '$',
      default: '3000',
      rule: 'nonneg',
      hint: 'Software, equipment, insurance, accounting. The employer covered these on the W-2 job.',
    },
    { kind: 'select', id: 'status', label: 'Filing status', default: 'single', options: FILING_STATUS_OPTIONS },
    {
      kind: 'select',
      id: 'qbi',
      label: 'Count the 20% QBI deduction?',
      default: 'yes',
      options: [
        { value: 'yes', label: 'Yes, under the 2026 income threshold' },
        { value: 'no', label: 'No' },
      ],
    },
  ],
  compute: (v) => {
    const status = v.status as FilingStatus;
    const hours = n(v.hours);
    const pto = n(v.pto);
    if (pto * (hours / 5) >= hours * 52) return { error: 'Paid days off leave no billable hours. Lower the days off.', field: 'pto' };
    const r = contractorRateToMatch({
      salary: n(v.salary),
      benefits: n(v.benefits),
      ptoDays: pto,
      hoursPerWeek: hours,
      expenses: n(v.expenses),
      status,
      useQbi: v.qbi === 'yes',
    });
    const c = r.contractor;
    const notes = [
      'Federal only, 2026 figures. Both sides use the standard deduction; state tax is left out because it hits both about the same.',
      'Benefits are treated as dollars you would replace from after-tax income. Self-employed health insurance can be deductible, so this runs slightly high for that part.',
    ];
    if (c.qbiCapped) notes.push(`Taxable income is over the 2026 QBI threshold of ${fmtMoney0(QBI_2026.value.threshold[status])}, where wage and service-business limits kick in. The QBI deduction is left out.`);
    return {
      hero: { label: '1099 rate to match the W-2 offer', value: fmtMoney(r.rate), unit: '/hr' },
      stats: [
        { label: '1099 revenue needed', value: fmtMoney0(r.revenue), sub: `over ${fmt(r.billableHours)} billable hours`, highlight: true },
        { label: 'W-2 hourly equivalent', value: fmtMoney(r.w2Hourly), sub: `salary over ${fmt(hours * 52)} paid hours` },
        { label: 'Rate multiple', value: `${fmtUpTo(r.multiple, 2)}x`, sub: 'the W-2 hourly rate' },
        { label: 'Self-employment tax', value: fmtMoney0(c.se.total), sub: '15.3% on 92.35% of profit' },
        { label: 'W-2 take-home + benefits', value: fmtMoney0(r.target), sub: 'what the 1099 side has to match' },
        { label: 'Value of paid days off', value: fmtMoney0(r.ptoValue), sub: `${fmt(pto)} days of salary` },
      ],
      summary: `To match ${fmtMoney0(n(v.salary))} a year plus benefits and ${fmt(pto)} paid days off, bill ${fmtMoney(r.rate)} an hour as a contractor. That's ${fmtUpTo(r.multiple, 2)} times the W-2 hourly rate.`,
      table: {
        caption: 'W-2 vs 1099 comparison',
        columns: ['Line', 'W-2 job', '1099 at matching rate'],
        rows: [
          ['Gross pay or revenue', fmtMoney0(n(v.salary)), fmtMoney0(r.revenue)],
          ['Business expenses', fmtMoney0(0), fmtMoney0(n(v.expenses))],
          ['Social Security and Medicare', fmtMoney0(r.w2.fica), fmtMoney0(c.se.total)],
          ['Half-SE-tax deduction', '—', fmtMoney0(c.se.halfDeduction)],
          ['QBI deduction', '—', fmtMoney0(c.qbi)],
          ['Federal income tax', fmtMoney0(r.w2.incomeTax), fmtMoney0(c.incomeTax)],
          ['Employer-paid benefits', fmtMoney0(n(v.benefits)), fmtMoney0(0)],
          ['After-tax total', fmtMoney0(r.target), fmtMoney0(c.afterTax)],
        ],
      },
      notes,
    };
  },
};

export default config;
