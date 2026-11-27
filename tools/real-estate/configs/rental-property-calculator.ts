import { fmt, fmtMoney, fmtMoney0, fmtPct } from '@/lib/format';
import { rentalDeal, rentalProjection } from '@/lib/math/real-estate';
import type { SimpleConfig } from '../../types';
import { fmtDscr, fmtReturn, money, n, pct, perMo, rateField, termField } from './_fields';

const config: SimpleConfig = {
  title: 'Rental property pro forma',
  fields: [
    money('price', 'Purchase price', '250000', undefined, 'positive'),
    pct('down', 'Down payment', '25', 'Enter 100 for an all-cash purchase.'),
    money('closing', 'Closing costs', '7500'),
    money('rehab', 'Rehab and make-ready', '5000'),
    rateField('7'),
    termField('30'),
    money('rent', 'Monthly rent, all units', '2400', undefined, 'positive'),
    money('otherIncome', 'Other monthly income', '0', 'Laundry, parking, storage, pet fees.'),
    pct('vacancy', 'Vacancy and credit loss', '5'),
    money('taxes', 'Property taxes per year', '3000'),
    money('insurance', 'Insurance per year', '1500'),
    pct('mgmt', 'Property management', '8', 'Percent of collected rent. Enter 0 if you self-manage.'),
    pct('maint', 'Maintenance and repairs', '5', 'Percent of collected rent.'),
    pct('capex', 'Capital expenditure reserve', '5', 'Percent of collected rent.'),
    money('hoa', 'HOA dues per month', '0'),
    money('utilities', 'Owner-paid utilities per month', '0'),
    pct('rentGrowth', 'Rent growth per year', '3', undefined, 20),
    pct('expGrowth', 'Expense growth per year', '3', undefined, 20),
    pct('appreciation', 'Appreciation per year', '3', undefined, 20),
  ],
  compute: (v) => {
    const input = {
      price: n(v.price),
      downPct: n(v.down),
      ratePct: n(v.rate),
      years: n(v.term),
      closingCosts: n(v.closing),
      rehab: n(v.rehab),
      monthlyRent: n(v.rent),
      otherMonthlyIncome: n(v.otherIncome),
      vacancyPct: n(v.vacancy),
      taxesAnnual: n(v.taxes),
      insuranceAnnual: n(v.insurance),
      managementPct: n(v.mgmt),
      maintenancePct: n(v.maint),
      capexPct: n(v.capex),
      hoaMonthly: n(v.hoa),
      utilitiesMonthly: n(v.utilities),
    };
    const d = rentalDeal(input);
    const years = rentalProjection({
      ...input,
      rentGrowthPct: n(v.rentGrowth),
      expenseGrowthPct: n(v.expGrowth),
      appreciationPct: n(v.appreciation),
      horizon: 30,
    });
    const y30 = years[years.length - 1];
    const firstPositive = years.find((y) => y.cashFlow > 0);
    const o = d.ops;
    const passes = d.rentToPricePct >= 1;

    const summary =
      d.annualCashFlow >= 0
        ? `Year one nets ${perMo(d.monthlyCashFlow)} after the mortgage, a ${fmtReturn(d.cashOnCashPct)} cash-on-cash return on ${fmtMoney0(d.cashInvested)}. On these growth rates, equity reaches ${fmtMoney0(y30.equity)} by year 30.`
        : `Year one loses ${perMo(-d.monthlyCashFlow)} after the mortgage.${firstPositive ? ` On these growth rates, cash flow turns positive in year ${firstPositive.year}.` : ' It never turns positive on these growth rates.'}`;

    return {
      hero: { label: 'Monthly cash flow', value: perMo(d.monthlyCashFlow) },
      stats: [
        { label: 'Collected income', value: perMo(o.effectiveGross / 12), sub: `${fmtMoney0(o.effectiveGross)} a year after vacancy` },
        { label: 'Operating expenses', value: perMo(o.totalExpenses / 12), sub: `${fmtMoney0(o.totalExpenses)} a year` },
        { label: 'Net operating income', value: perMo(o.noi / 12), sub: `${fmtMoney0(o.noi)} a year` },
        { label: 'Mortgage payment', value: fmtMoney(d.monthlyPayment), sub: `${fmtMoney0(d.annualDebtService)} a year on ${fmtMoney0(d.loanAmount)}` },
        { label: 'Annual cash flow', value: fmtMoney0(d.annualCashFlow), sub: `${fmtMoney0(d.cashInvested)} cash invested`, highlight: true },
        { label: 'Cap rate', value: fmtPct(d.capRatePct), sub: 'NOI / price' },
        { label: 'Cash-on-cash return', value: fmtReturn(d.cashOnCashPct), sub: 'cash flow / cash invested' },
        { label: 'DSCR', value: fmtDscr(d.dscr), sub: 'NOI / debt service' },
        { label: 'Gross rent multiplier', value: fmt(d.grm, 2), sub: 'price / annual gross rent' },
        { label: '1% rule', value: fmtPct(d.rentToPricePct), sub: passes ? 'passes: rent is at least 1% of price' : 'fails: rent is under 1% of price' },
      ],
      summary,
      table: {
        caption: '30-year cash flow and equity',
        columns: ['Year', 'NOI', 'Cash flow', 'Total cash flow', 'Loan balance', 'Value', 'Equity'],
        rows: years.map((y) => [
          String(y.year),
          fmtMoney0(y.noi),
          fmtMoney0(y.cashFlow),
          fmtMoney0(y.cumulativeCashFlow),
          fmtMoney0(y.loanBalance),
          fmtMoney0(y.value),
          fmtMoney0(y.equity),
        ]),
      },
      notes: [
        `Monthly expenses: taxes ${fmtMoney0(o.taxes / 12)}, insurance ${fmtMoney0(o.insurance / 12)}, management ${fmtMoney0(o.management / 12)}, maintenance ${fmtMoney0(o.maintenance / 12)}, capex ${fmtMoney0(o.capex / 12)}, HOA ${fmtMoney0(o.hoa / 12)}, utilities ${fmtMoney0(o.utilities / 12)}.`,
        `Break-even occupancy: ${fmtPct(d.breakEvenOccupancyPct, 1)} of full rent covers expenses and the mortgage.`,
        'Pre-tax. Value grows from the purchase price and ignores selling costs.',
      ],
    };
  },
};

export default config;
