import { fmtMoney, fmtMoney0, fmtPct } from '@/lib/format';
import { houseHack } from '@/lib/math/real-estate';
import type { SimpleConfig } from '../../types';
import { money, n, pct, perMo, rateField, termField } from './_fields';

const config: SimpleConfig = {
  title: 'House hack',
  fields: [
    {
      kind: 'select',
      id: 'units',
      label: 'Units in the building',
      default: '2',
      options: [
        { value: '2', label: '2 units (duplex)' },
        { value: '3', label: '3 units (triplex)' },
        { value: '4', label: '4 units (fourplex)' },
      ],
      hint: 'You live in one. The rest are rented.',
    },
    money('price', 'Purchase price', '360000', undefined, 'positive'),
    pct('down', 'Down payment', '3.5', 'Federal law sets 3.5% as the FHA floor. Your lender may ask for more.'),
    money('closing', 'Closing costs', '9000'),
    rateField('6.5'),
    termField('30'),
    money('taxes', 'Property taxes per year', '5400'),
    money('insurance', 'Insurance per year', '1800'),
    money('mi', 'Mortgage insurance per month', '160', 'Example only. Use the figure on your loan estimate, or 0 if your loan has none.'),
    money('rent', 'Rent per rented unit, monthly', '1900', undefined, 'positive'),
    money('ownRent', 'Rent your unit would get', '1900', 'Used for the move-out numbers.'),
    pct('vacancy', 'Vacancy and credit loss', '5'),
    pct('reserves', 'Repairs and capex reserve', '10', 'Percent of collected rent.'),
    pct('mgmt', 'Management after you move out', '8', 'Percent of collected rent. Enter 0 to keep self-managing.'),
    money('other', 'HOA and owner-paid utilities per month', '0'),
    money('current', 'Your current rent or housing cost', '1800', 'What you pay now, to compare.'),
  ],
  compute: (v) => {
    const r = houseHack({
      units: n(v.units),
      price: n(v.price),
      downPct: n(v.down),
      ratePct: n(v.rate),
      years: n(v.term),
      closingCosts: n(v.closing),
      taxesAnnual: n(v.taxes),
      insuranceAnnual: n(v.insurance),
      mortgageInsuranceMonthly: n(v.mi),
      rentPerUnit: n(v.rent),
      ownUnitRent: n(v.ownRent),
      vacancyPct: n(v.vacancy),
      reservesPct: n(v.reserves),
      managementPct: n(v.mgmt),
      otherMonthly: n(v.other),
      currentHousingCost: n(v.current),
    });
    const units = r.rentedUnits === 1 ? '1 unit' : `${r.rentedUnits} units`;
    const living =
      r.effectiveHousingCost <= 0
        ? `The tenants in ${units} cover your whole payment and put ${perMo(-r.effectiveHousingCost)} in your pocket.`
        : `After the tenants in ${units} pay, living here costs you ${perMo(r.effectiveHousingCost)}.`;
    const compare =
      r.savingsVsCurrent >= 0
        ? `That's ${fmtMoney0(r.savingsVsCurrent)} a month less than you pay now.`
        : `That's ${fmtMoney0(-r.savingsVsCurrent)} a month more than you pay now.`;

    return {
      hero: { label: 'Your effective housing cost', value: perMo(r.effectiveHousingCost) },
      stats: [
        { label: 'Savings vs current housing', value: perMo(r.savingsVsCurrent), sub: `${fmtMoney0(r.savingsVsCurrent * 12)} a year`, highlight: true },
        { label: 'Total payment (PITI + MI)', value: fmtMoney(r.pitiMonthly), sub: `${fmtMoney(r.monthlyPayment)} principal and interest` },
        { label: 'Net rent from tenants', value: perMo(r.netRentMonthly), sub: `${fmtPct(r.pitiCoveredPct, 0)} of the payment covered` },
        { label: 'Cash flow if you move out', value: perMo(r.moveOutCashFlow), sub: 'all units rented, with management' },
        { label: 'Cash to close', value: fmtMoney0(r.cashToClose), sub: `${fmtMoney0(r.downPayment)} down + ${fmtMoney0(n(v.closing))} closing` },
        { label: 'Loan amount', value: fmtMoney0(r.loanAmount), sub: `${fmtPct(100 - n(v.down))} of the price` },
      ],
      summary: `${living} ${compare}`,
      table: {
        caption: 'Monthly budget, living there vs moved out',
        columns: ['Line', 'Living there', 'Moved out'],
        rows: [
          ['Rent collected', fmtMoney0(r.grossRentMonthly * (1 - n(v.vacancy) / 100)), fmtMoney0((r.grossRentMonthly + n(v.ownRent)) * (1 - n(v.vacancy) / 100))],
          [
            'Repairs, capex and management',
            fmtMoney0(-r.grossRentMonthly * (1 - n(v.vacancy) / 100) * (n(v.reserves) / 100)),
            fmtMoney0(-(r.grossRentMonthly + n(v.ownRent)) * (1 - n(v.vacancy) / 100) * ((n(v.reserves) + n(v.mgmt)) / 100)),
          ],
          ['Principal and interest', fmtMoney0(-r.monthlyPayment), fmtMoney0(-r.monthlyPayment)],
          ['Taxes and insurance', fmtMoney0(-(n(v.taxes) + n(v.insurance)) / 12), fmtMoney0(-(n(v.taxes) + n(v.insurance)) / 12)],
          ['Mortgage insurance', fmtMoney0(-n(v.mi)), fmtMoney0(-n(v.mi))],
          ['HOA and utilities', fmtMoney0(-n(v.other)), fmtMoney0(-n(v.other))],
          ['Net', fmtMoney0(-r.effectiveHousingCost), fmtMoney0(r.moveOutCashFlow)],
        ],
      },
      notes: [
        'Living there, a negative net is your housing cost. Moved out, it is your cash flow.',
        'Owner-occupied loans need you to live there as your main home. Check the occupancy term in your loan papers before you move.',
      ],
    };
  },
};

export default config;
