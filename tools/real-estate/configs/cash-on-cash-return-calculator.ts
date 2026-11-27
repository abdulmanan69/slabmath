import { fmtMoney, fmtMoney0, fmtPct } from '@/lib/format';
import { rentalDeal } from '@/lib/math/real-estate';
import type { SimpleConfig } from '../../types';
import { fmtReturn, money, n, pct, perMo, rateField, termField } from './_fields';

const config: SimpleConfig = {
  title: 'Cash-on-cash return',
  fields: [
    money('price', 'Purchase price', '250000', undefined, 'positive'),
    pct('down', 'Down payment', '25', 'Enter 100 for an all-cash purchase.'),
    money('closing', 'Closing costs', '7500', 'Lender fees, title, escrow, inspection.'),
    money('rehab', 'Rehab and make-ready', '5000', 'Repairs you pay before the first tenant.'),
    rateField('7'),
    termField('30'),
    money('rent', 'Monthly rent, all units', '2400', undefined, 'positive'),
    pct('vacancy', 'Vacancy and credit loss', '5'),
    money('taxes', 'Property taxes per year', '3000'),
    money('insurance', 'Insurance per year', '1500'),
    pct('opex', 'Management, repairs and capex', '18', 'Percent of collected rent. 8% management plus 10% for repairs and big-ticket reserves is a common start.'),
    money('other', 'HOA and owner-paid utilities per month', '0'),
  ],
  compute: (v) => {
    const d = rentalDeal({
      price: n(v.price),
      downPct: n(v.down),
      ratePct: n(v.rate),
      years: n(v.term),
      closingCosts: n(v.closing),
      rehab: n(v.rehab),
      monthlyRent: n(v.rent),
      vacancyPct: n(v.vacancy),
      taxesAnnual: n(v.taxes),
      insuranceAnnual: n(v.insurance),
      managementPct: n(v.opex),
      maintenancePct: 0,
      capexPct: 0,
      hoaMonthly: n(v.other),
    });
    const coc = d.cashOnCashPct;
    const summary =
      d.annualCashFlow < 0
        ? `This deal loses ${fmtMoney0(-d.annualCashFlow)} a year before taxes. You'd feed it ${perMo(-d.monthlyCashFlow)} on top of the ${fmtMoney0(d.cashInvested)} you put in.`
        : `Your ${fmtMoney0(d.cashInvested)} in cash earns ${fmtMoney0(d.annualCashFlow)} a year before taxes: a ${fmtReturn(coc)} cash-on-cash return.`;
    return {
      hero: { label: 'Cash-on-cash return', value: fmtReturn(coc) },
      stats: [
        { label: 'Annual cash flow', value: fmtMoney0(d.annualCashFlow), sub: `${perMo(d.monthlyCashFlow)} before taxes`, highlight: true },
        {
          label: 'Cash invested',
          value: fmtMoney0(d.cashInvested),
          sub: `${fmtMoney0(d.downPayment)} down + ${fmtMoney0(n(v.closing))} closing + ${fmtMoney0(n(v.rehab))} rehab`,
        },
        { label: 'Mortgage payment', value: fmtMoney(d.monthlyPayment), sub: `principal and interest on ${fmtMoney0(d.loanAmount)}` },
        { label: 'Net operating income', value: fmtMoney0(d.ops.noi), sub: `${fmtPct(d.capRatePct)} cap rate` },
      ],
      summary,
      table: {
        caption: 'Cash flow breakdown',
        columns: ['Line', 'Monthly', 'Annual'],
        rows: [
          ['Gross rent', fmtMoney0(d.ops.grossRent / 12), fmtMoney0(d.ops.grossRent)],
          ['Vacancy', fmtMoney0(-d.ops.vacancyLoss / 12), fmtMoney0(-d.ops.vacancyLoss)],
          ['Operating expenses', fmtMoney0(-d.ops.totalExpenses / 12), fmtMoney0(-d.ops.totalExpenses)],
          ['Net operating income', fmtMoney0(d.ops.noi / 12), fmtMoney0(d.ops.noi)],
          ['Mortgage (P&I)', fmtMoney0(-d.monthlyPayment), fmtMoney0(-d.annualDebtService)],
          ['Cash flow', fmtMoney0(d.monthlyCashFlow), fmtMoney0(d.annualCashFlow)],
        ],
      },
      notes: [
        'Year-one, pre-tax. Principal paydown and appreciation are not cash in your pocket, so they are left out.',
        'Taxes and insurance are entered as operating expenses, not escrowed into the payment.',
      ],
    };
  },
};

export default config;
