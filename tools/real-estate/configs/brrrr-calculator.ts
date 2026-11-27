import { fmtMoney, fmtMoney0, fmtPct } from '@/lib/format';
import { brrrr } from '@/lib/math/real-estate';
import type { SimpleConfig } from '../../types';
import { fmtDscr, fmtReturn, money, n, pct, perMo, rateField, termField } from './_fields';

const config: SimpleConfig = {
  title: 'BRRRR deal',
  fields: [
    money('price', 'Purchase price', '150000', undefined, 'positive'),
    money('closing', 'Purchase closing costs', '4000'),
    money('rehab', 'Rehab budget', '40000'),
    money('holding', 'Holding costs until the refinance', '6000', 'Loan interest, taxes, insurance and utilities while the place sits empty.'),
    money('loan1', 'Purchase or rehab loan', '0', 'Hard-money or private loan the refinance pays off. 0 for an all-cash buy.'),
    money('arv', 'After-repair value (ARV)', '250000', 'What the appraiser should say it is worth once the work is done.', 'positive'),
    pct('ltv', 'Refinance loan-to-value', '75', 'Lenders cap cash-out refinances on rentals. Ask yours for the limit.'),
    money('refiClosing', 'Refinance closing costs', '5000'),
    rateField('7', 'Refinance interest rate'),
    termField('30', 'Refinance term'),
    money('rent', 'Monthly rent after rehab', '2200', undefined, 'positive'),
    pct('vacancy', 'Vacancy and credit loss', '5'),
    money('taxes', 'Property taxes per year', '2500'),
    money('insurance', 'Insurance per year', '1200'),
    pct('opex', 'Management, repairs and capex', '18', 'Percent of collected rent.'),
  ],
  compute: (v) => {
    const loan1 = n(v.loan1);
    const allIn = n(v.price) + n(v.closing) + n(v.rehab) + n(v.holding);
    if (loan1 > allIn) {
      return { error: `The purchase loan can't be more than the ${fmtMoney0(allIn)} the project costs.`, field: 'loan1' };
    }
    const r = brrrr({
      purchasePrice: n(v.price),
      purchaseClosing: n(v.closing),
      rehab: n(v.rehab),
      holdingCosts: n(v.holding),
      purchaseLoan: loan1,
      arv: n(v.arv),
      refiLtvPct: n(v.ltv),
      refiClosing: n(v.refiClosing),
      refiRatePct: n(v.rate),
      refiYears: n(v.term),
      monthlyRent: n(v.rent),
      vacancyPct: n(v.vacancy),
      taxesAnnual: n(v.taxes),
      insuranceAnnual: n(v.insurance),
      managementPct: n(v.opex),
      maintenancePct: 0,
      capexPct: 0,
    });

    const allBack = r.cashLeftIn <= 0;
    const left = allBack ? fmtMoney0(0) : fmtMoney0(r.cashLeftIn);
    const cashOutLabel = r.cashOut >= 0 ? 'Cash out at refinance' : 'Cash to bring to the refinance';
    const summary = allBack
      ? r.annualCashFlow > 0
        ? `The refinance hands back all ${fmtMoney0(r.cashIn)} you put in${r.cashLeftIn < 0 ? `, plus ${fmtMoney0(-r.cashLeftIn)} extra` : ''}. With ${perMo(r.monthlyCashFlow)} of cash flow and none of your money left in, the return is infinite.`
        : `The refinance hands back all your cash, but the rent doesn't cover the new loan. You'd feed it ${perMo(-r.monthlyCashFlow)}.`
      : r.annualCashFlow >= 0
        ? `You leave ${left} in the deal and it pays ${perMo(r.monthlyCashFlow)} after the refinance: ${fmtReturn(r.cashOnCashPct)} cash-on-cash.`
        : `You leave ${left} in the deal, and the rent doesn't cover the new loan. You'd feed it ${perMo(-r.monthlyCashFlow)}.`;

    return {
      hero: { label: 'Cash left in the deal', value: left },
      stats: [
        {
          label: cashOutLabel,
          value: fmtMoney0(Math.abs(r.cashOut)),
          sub: `${fmtMoney0(r.newLoan)} loan - ${fmtMoney0(n(v.refiClosing))} closing${loan1 > 0 ? ` - ${fmtMoney0(loan1)} payoff` : ''}`,
          highlight: true,
        },
        { label: 'New payment', value: fmtMoney(r.newMonthlyPayment), sub: `principal and interest, ${n(v.term)} years` },
        { label: 'Cash flow after refinance', value: perMo(r.monthlyCashFlow), sub: `${fmtMoney0(r.annualCashFlow)} a year before taxes` },
        { label: 'Cash-on-cash after refinance', value: fmtReturn(r.cashOnCashPct), sub: allBack ? 'none of your cash left in' : `on ${left} left in` },
        { label: 'Equity after refinance', value: fmtMoney0(r.equityAfterRefi), sub: `ARV minus the new loan` },
        { label: 'All-in cost vs ARV', value: fmtPct(r.allInPctOfArv, 1), sub: `${fmtMoney0(r.allInCost)} all in` },
      ],
      summary,
      table: {
        caption: 'Deal summary',
        columns: ['Line', 'Amount'],
        rows: [
          ['Purchase price', fmtMoney0(n(v.price))],
          ['Purchase closing costs', fmtMoney0(n(v.closing))],
          ['Rehab', fmtMoney0(n(v.rehab))],
          ['Holding costs', fmtMoney0(n(v.holding))],
          ['All-in cost', fmtMoney0(r.allInCost)],
          ['Purchase loan', fmtMoney0(loan1)],
          ['Your cash in', fmtMoney0(r.cashIn)],
          [`New loan at ${fmtPct(n(v.ltv))} of ARV`, fmtMoney0(r.newLoan)],
          ['Refinance closing costs', fmtMoney0(-n(v.refiClosing))],
          ['Purchase loan payoff', fmtMoney0(-loan1)],
          ['Cash back to you', fmtMoney0(r.cashOut)],
          ['Cash left in the deal', fmtMoney0(r.cashLeftIn)],
          ['Net operating income, per year', fmtMoney0(r.ops.noi)],
          ['New loan payments, per year', fmtMoney0(-r.newMonthlyPayment * 12)],
          ['Cash flow, per year', fmtMoney0(r.annualCashFlow)],
        ],
      },
      notes: [
        `Debt service coverage after the refinance: ${fmtDscr(r.dscr)}. Under 1.00 means rent doesn't cover the loan.`,
        'The appraisal sets the ARV, not your estimate. Run a lower ARV to see how much cash stays stuck.',
      ],
    };
  },
};

export default config;
