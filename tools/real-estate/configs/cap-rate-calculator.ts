import { fmtMoney0, fmtPct } from '@/lib/format';
import { capRate, operatingStatement, valueAtCapRate } from '@/lib/math/real-estate';
import type { SimpleConfig } from '../../types';
import { money, n, pct } from './_fields';

const config: SimpleConfig = {
  title: 'Cap rate',
  fields: [
    money('price', 'Purchase price or value', '250000', 'Asking price, offer or appraised value.', 'positive'),
    money('rent', 'Monthly rent, all units', '2400', undefined, 'positive'),
    money('other', 'Other monthly income', '0', 'Laundry, parking, storage, pet fees.'),
    pct('vacancy', 'Vacancy and credit loss', '5', 'Share of rent you expect not to collect.'),
    money('taxes', 'Property taxes per year', '3000'),
    money('insurance', 'Insurance per year', '1500'),
    pct('mgmt', 'Property management', '8', 'Percent of collected rent. Enter 0 if you self-manage.'),
    pct('maint', 'Maintenance and repairs', '5', 'Percent of collected rent.'),
    pct('capex', 'Capital expenditure reserve', '5', 'Roof, HVAC, water heater. Percent of collected rent.'),
    money('hoa', 'HOA dues per month', '0'),
    money('utilities', 'Owner-paid utilities per month', '0', 'Water, sewer, trash, common-area power.'),
    pct('target', 'Target cap rate', '8', 'The cap rate you want to buy at.', 100, 'positive'),
  ],
  compute: (v) => {
    const price = n(v.price);
    const s = operatingStatement({
      monthlyRent: n(v.rent),
      otherMonthlyIncome: n(v.other),
      vacancyPct: n(v.vacancy),
      taxesAnnual: n(v.taxes),
      insuranceAnnual: n(v.insurance),
      managementPct: n(v.mgmt),
      maintenancePct: n(v.maint),
      capexPct: n(v.capex),
      hoaMonthly: n(v.hoa),
      utilitiesMonthly: n(v.utilities),
    });
    const cap = capRate(s.noi, price);
    const target = n(v.target);
    const atTarget = valueAtCapRate(s.noi, target);
    const expenseRatio = s.effectiveGross > 0 ? (s.totalExpenses / s.effectiveGross) * 100 : 0;
    const gap = price - atTarget;

    const summary =
      s.noi <= 0
        ? `Expenses of ${fmtMoney0(s.totalExpenses)} a year eat all ${fmtMoney0(s.effectiveGross)} of collected income. There is no positive cap rate at any price.`
        : gap > 0
          ? `This property nets ${fmtMoney0(s.noi)} a year, a ${fmtPct(cap)} cap rate at ${fmtMoney0(price)}. To buy at ${fmtPct(target)}, pay ${fmtMoney0(atTarget)} or less.`
          : `This property nets ${fmtMoney0(s.noi)} a year, a ${fmtPct(cap)} cap rate at ${fmtMoney0(price)}. That beats your ${fmtPct(target)} target, which supports up to ${fmtMoney0(atTarget)}.`;

    const row = (label: string, annual: number) => [label, fmtMoney0(annual / 12), fmtMoney0(annual)];
    return {
      hero: { label: 'Cap rate', value: fmtPct(cap) },
      stats: [
        { label: 'Net operating income', value: fmtMoney0(s.noi), sub: `${fmtMoney0(s.noi / 12)} a month`, highlight: true },
        { label: 'Collected income', value: fmtMoney0(s.effectiveGross), sub: `after ${fmtMoney0(s.vacancyLoss)} vacancy` },
        { label: 'Operating expenses', value: fmtMoney0(s.totalExpenses), sub: `${fmtPct(expenseRatio, 1)} of collected income` },
        {
          label: `Price for a ${fmtPct(target)} cap`,
          value: s.noi > 0 ? fmtMoney0(atTarget) : 'None',
          sub: s.noi > 0 ? (gap > 0 ? `${fmtMoney0(gap)} under your price` : `${fmtMoney0(-gap)} above your price`) : 'NOI is not positive',
        },
      ],
      summary,
      table: {
        caption: 'Operating statement',
        columns: ['Line', 'Monthly', 'Annual'],
        rows: [
          row('Gross rent', s.grossRent),
          row('Other income', s.otherIncome),
          row('Vacancy and credit loss', -s.vacancyLoss),
          row('Collected income', s.effectiveGross),
          row('Property taxes', -s.taxes),
          row('Insurance', -s.insurance),
          row('Management', -s.management),
          row('Maintenance', -s.maintenance),
          row('Capex reserve', -s.capex),
          row('HOA', -s.hoa),
          row('Utilities', -s.utilities),
          row('Net operating income', s.noi),
        ],
      },
      notes: ['NOI leaves out the mortgage, depreciation and income tax on purpose. Cap rate measures the property, not your financing.'],
    };
  },
};

export default config;
