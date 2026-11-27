import { describe, expect, it } from 'vitest';
import { runConfig } from '../validate';
import type { SimpleOutput } from '../../tools/types';
import capRateConfig from '../../tools/real-estate/configs/cap-rate-calculator';
import cocConfig from '../../tools/real-estate/configs/cash-on-cash-return-calculator';
import brrrrConfig from '../../tools/real-estate/configs/brrrr-calculator';
import houseHackConfig from '../../tools/real-estate/configs/house-hacking-calculator';
import rentalConfig from '../../tools/real-estate/configs/rental-property-calculator';
import {
  annualDebtService,
  brrrr,
  capRate,
  cashOnCash,
  dscr,
  grm,
  houseHack,
  loanBalance,
  mortgagePayment,
  noi,
  operatingStatement,
  rentalDeal,
  rentalProjection,
  rentToPricePct,
  valueAtCapRate,
  type OperatingInputs,
} from './real-estate';

/** The shared example property: $250,000, $2,400 rent. */
const OPS: OperatingInputs = {
  monthlyRent: 2400,
  vacancyPct: 5,
  taxesAnnual: 3000,
  insuranceAnnual: 1500,
  managementPct: 8,
  maintenancePct: 5,
  capexPct: 5,
};
const DEAL = { ...OPS, price: 250000, downPct: 25, ratePct: 7, years: 30, closingCosts: 7500, rehab: 5000 };

function out(config: Parameters<typeof runConfig>[0], overrides: Parameters<typeof runConfig>[1] = {}): SimpleOutput {
  const r = runConfig(config, overrides);
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.output as SimpleOutput;
}
function errors(config: Parameters<typeof runConfig>[0], overrides: Parameters<typeof runConfig>[1]) {
  const r = runConfig(config, overrides);
  if (r.ok) throw new Error('expected errors');
  return r.errors;
}
const stat = (o: SimpleOutput, label: string) => o.stats.find((s) => s.label === label)?.value;

describe('mortgagePayment', () => {
  it('matches the standard amortization formula', () => {
    expect(mortgagePayment(187500, 7, 30)).toBeCloseTo(1247.44, 2);
    expect(mortgagePayment(200000, 6, 30)).toBeCloseTo(1199.1, 2);
    expect(mortgagePayment(100000, 5, 15)).toBeCloseTo(790.79, 2);
  });
  it('0% rate is straight principal over the term', () => {
    expect(mortgagePayment(120000, 0, 10)).toBe(1000);
  });
  it('no loan, no payment', () => {
    expect(mortgagePayment(0, 7, 30)).toBe(0);
    expect(mortgagePayment(-5, 7, 30)).toBe(0);
  });
});

describe('loanBalance and annualDebtService', () => {
  it('starts at the principal and ends at 0', () => {
    expect(loanBalance(187500, 7, 30, 0)).toBe(187500);
    expect(loanBalance(187500, 7, 30, 360)).toBe(0);
    expect(loanBalance(187500, 7, 30, 400)).toBe(0);
  });
  it('after year one of a 7% 30-year loan, about $1,905 of principal is paid', () => {
    expect(loanBalance(187500, 7, 30, 12)).toBeCloseTo(185595.36, 1);
  });
  it('0% balance falls in a straight line', () => {
    expect(loanBalance(120000, 0, 10, 60)).toBeCloseTo(60000, 6);
  });
  it('debt service stops after the term', () => {
    expect(annualDebtService(100000, 5, 15, 15)).toBeCloseTo(790.79 * 12, 0);
    expect(annualDebtService(100000, 5, 15, 16)).toBe(0);
  });
});

describe('operating statement and NOI', () => {
  it('example property: $27,360 collected, $9,424.80 expenses, $17,935.20 NOI', () => {
    const s = operatingStatement(OPS);
    expect(s.grossRent).toBe(28800);
    expect(s.vacancyLoss).toBeCloseTo(1440, 6);
    expect(s.effectiveGross).toBeCloseTo(27360, 6);
    expect(s.management).toBeCloseTo(2188.8, 6);
    expect(s.totalExpenses).toBeCloseTo(9424.8, 6);
    expect(noi(OPS)).toBeCloseTo(17935.2, 6);
  });
  it('other income is subject to vacancy; HOA and utilities are monthly', () => {
    const s = operatingStatement({ ...OPS, otherMonthlyIncome: 100, hoaMonthly: 50, utilitiesMonthly: 25 });
    expect(s.otherIncome).toBe(1200);
    expect(s.effectiveGross).toBeCloseTo(30000 * 0.95, 6);
    expect(s.hoa + s.utilities).toBe(900);
  });
  it('100% vacancy leaves fixed costs as a negative NOI', () => {
    expect(noi({ ...OPS, vacancyPct: 100 })).toBeCloseTo(-4500, 6);
  });
});

describe('ratios', () => {
  it('cap rate and its inverse', () => {
    expect(capRate(17935.2, 250000)).toBeCloseTo(7.174, 3);
    expect(valueAtCapRate(17935.2, 8)).toBeCloseTo(224190, 6);
    expect(capRate(1000, 0)).toBeNaN();
    expect(valueAtCapRate(1000, 0)).toBeNaN();
  });
  it('cash-on-cash, including no cash left in', () => {
    expect(cashOnCash(2965.89, 75000)).toBeCloseTo(3.95, 2);
    expect(cashOnCash(1000, 0)).toBe(Number.POSITIVE_INFINITY);
    expect(cashOnCash(1000, -500)).toBe(Number.POSITIVE_INFINITY);
    expect(cashOnCash(-1000, 0)).toBe(Number.NEGATIVE_INFINITY);
    expect(cashOnCash(0, 0)).toBe(0);
  });
  it('DSCR, GRM and the 1% rule', () => {
    expect(dscr(17935.2, 14969.31)).toBeCloseTo(1.198, 3);
    expect(dscr(17935.2, 0)).toBe(Number.POSITIVE_INFINITY);
    expect(grm(250000, 28800)).toBeCloseTo(8.68, 2);
    expect(grm(250000, 0)).toBe(Number.POSITIVE_INFINITY);
    expect(rentToPricePct(2400, 250000)).toBeCloseTo(0.96, 10);
    expect(rentToPricePct(2500, 250000)).toBe(1);
  });
});

describe('rentalDeal', () => {
  it('example: $75,000 in, $2,966 a year, 3.95% cash-on-cash', () => {
    const d = rentalDeal(DEAL);
    expect(d.downPayment).toBe(62500);
    expect(d.loanAmount).toBe(187500);
    expect(d.cashInvested).toBe(75000);
    expect(d.annualCashFlow).toBeCloseTo(2965.89, 2);
    expect(d.cashOnCashPct).toBeCloseTo(3.95, 2);
    expect(d.dscr).toBeCloseTo(1.198, 3);
    expect(d.breakEvenOccupancyPct).toBeCloseTo(84.7, 1);
  });
  it('all cash: no loan, cash flow equals NOI, DSCR is infinite', () => {
    const d = rentalDeal({ ...DEAL, downPct: 100 });
    expect(d.loanAmount).toBe(0);
    expect(d.annualCashFlow).toBeCloseTo(17935.2, 6);
    expect(d.dscr).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('rentalProjection', () => {
  const rows = rentalProjection({ ...DEAL, rentGrowthPct: 3, expenseGrowthPct: 3, appreciationPct: 3 });
  it('30 rows, one per year', () => {
    expect(rows).toHaveLength(30);
    expect(rows[0].year).toBe(1);
    expect(rows[29].year).toBe(30);
  });
  it('year one matches the deal; the loan is gone at year 30', () => {
    expect(rows[0].cashFlow).toBeCloseTo(2965.89, 2);
    expect(rows[0].value).toBeCloseTo(257500, 6);
    expect(rows[29].loanBalance).toBe(0);
    expect(rows[29].equity).toBeCloseTo(rows[29].value, 6);
  });
  it('equal growth on rent and expenses grows NOI at the same rate', () => {
    expect(rows[1].noi / rows[0].noi).toBeCloseTo(1.03, 10);
  });
  it('cumulative cash flow is the running sum', () => {
    const sum = rows.slice(0, 10).reduce((a, r) => a + r.cashFlow, 0);
    expect(rows[9].cumulativeCashFlow).toBeCloseTo(sum, 6);
  });
  it('a 15-year loan drops debt service to 0 in year 16', () => {
    const r15 = rentalProjection({ ...DEAL, years: 15, rentGrowthPct: 0, expenseGrowthPct: 0, appreciationPct: 0 });
    expect(r15[15].debtService).toBe(0);
    expect(r15[15].cashFlow).toBeCloseTo(17935.2, 6);
  });
});

const BRRRR = {
  ...OPS,
  monthlyRent: 2200,
  taxesAnnual: 2500,
  insuranceAnnual: 1200,
  managementPct: 18,
  maintenancePct: 0,
  capexPct: 0,
  purchasePrice: 150000,
  purchaseClosing: 4000,
  rehab: 40000,
  holdingCosts: 6000,
  purchaseLoan: 0,
  arv: 250000,
  refiLtvPct: 75,
  refiClosing: 5000,
  refiRatePct: 7,
  refiYears: 30,
};

describe('brrrr', () => {
  it('example: $200,000 in, $182,500 back, $17,500 left in', () => {
    const r = brrrr(BRRRR);
    expect(r.allInCost).toBe(200000);
    expect(r.newLoan).toBe(187500);
    expect(r.cashOut).toBe(182500);
    expect(r.cashLeftIn).toBe(17500);
    expect(r.equityAfterRefi).toBe(62500);
    expect(r.newMonthlyPayment).toBeCloseTo(1247.44, 2);
    expect(r.ops.noi).toBeCloseTo(16865.6, 6);
    expect(r.monthlyCashFlow).toBeCloseTo(158.02, 2);
    expect(r.cashOnCashPct).toBeCloseTo(10.84, 2);
  });
  it('a hard-money loan is paid off from the refinance, and cash left in is unchanged', () => {
    const r = brrrr({ ...BRRRR, purchaseLoan: 150000 });
    expect(r.cashIn).toBe(50000);
    expect(r.cashOut).toBe(32500);
    expect(r.cashLeftIn).toBe(17500);
  });
  it('a high ARV pulls out every dollar: infinite return', () => {
    const r = brrrr({ ...BRRRR, arv: 280000 });
    expect(r.cashLeftIn).toBeLessThan(0);
    expect(r.cashOnCashPct).toBe(Number.POSITIVE_INFINITY);
  });
  it('a low appraisal means bringing cash to the refinance', () => {
    const r = brrrr({ ...BRRRR, purchaseLoan: 180000, arv: 200000 });
    expect(r.cashOut).toBe(150000 - 5000 - 180000);
    expect(r.cashLeftIn).toBe(20000 + 35000);
  });
});

const HH = {
  units: 2,
  price: 360000,
  downPct: 3.5,
  ratePct: 6.5,
  years: 30,
  rentPerUnit: 1900,
  ownUnitRent: 1900,
  vacancyPct: 5,
  taxesAnnual: 5400,
  insuranceAnnual: 1800,
  mortgageInsuranceMonthly: 160,
  reservesPct: 10,
  managementPct: 8,
  otherMonthly: 0,
  closingCosts: 9000,
  currentHousingCost: 1800,
};

describe('houseHack', () => {
  it('duplex example: $2,955.80 PITI, $1,624.50 net rent, $1,331 housing cost', () => {
    const r = houseHack(HH);
    expect(r.loanAmount).toBeCloseTo(347400, 6);
    expect(r.monthlyPayment).toBeCloseTo(2195.8, 2);
    expect(r.pitiMonthly).toBeCloseTo(2955.8, 2);
    expect(r.netRentMonthly).toBeCloseTo(1624.5, 6);
    expect(r.effectiveHousingCost).toBeCloseTo(1331.3, 2);
    expect(r.savingsVsCurrent).toBeCloseTo(468.7, 2);
    expect(r.moveOutCashFlow).toBeCloseTo(4.4, 2);
    expect(r.cashToClose).toBeCloseTo(21600, 6);
  });
  it('a fourplex rents three units', () => {
    const r = houseHack({ ...HH, units: 4 });
    expect(r.rentedUnits).toBe(3);
    expect(r.netRentMonthly).toBeCloseTo(1624.5 * 3, 6);
    expect(r.effectiveHousingCost).toBeLessThan(0);
  });
});

/* ---------------- Configs: normal, boundary, invalid ---------------- */

describe('cap-rate-calculator config', () => {
  it('defaults: 7.17% cap, $224,190 at an 8% target', () => {
    const o = out(capRateConfig);
    expect(o.hero.value).toBe('7.17%');
    expect(stat(o, 'Net operating income')).toBe('$17,935');
    expect(stat(o, 'Price for a 8% cap')).toBe('$224,190');
    expect(o.table?.rows).toHaveLength(12);
  });
  it('boundary: 100% vacancy shows a negative cap rate and no target price', () => {
    const o = out(capRateConfig, { vacancy: '100' });
    expect(o.hero.value).toBe('-1.8%');
    expect(stat(o, 'Price for a 8% cap')).toBe('None');
  });
  it('invalid: zero price, vacancy over 100, zero target', () => {
    expect(errors(capRateConfig, { price: '0' }).price).toMatch(/greater than 0/);
    expect(errors(capRateConfig, { vacancy: '120' }).vacancy).toMatch(/more than 100/);
    expect(errors(capRateConfig, { target: '0' }).target).toMatch(/greater than 0/);
    expect(errors(capRateConfig, { taxes: '-1' }).taxes).toMatch(/negative/);
  });
});

describe('cash-on-cash-return-calculator config', () => {
  it('defaults: 3.95% on $75,000', () => {
    const o = out(cocConfig);
    expect(o.hero.value).toBe('3.95%');
    expect(stat(o, 'Cash invested')).toBe('$75,000');
    expect(stat(o, 'Mortgage payment')).toBe('$1,247.44');
  });
  it('boundary: no cash in, positive cash flow is infinite', () => {
    const o = out(cocConfig, { down: '0', closing: '0', rehab: '0', rate: '0', term: '40' });
    expect(o.hero.value).toBe('Infinite');
  });
  it('boundary: all cash, cash flow equals NOI', () => {
    const o = out(cocConfig, { down: '100' });
    expect(stat(o, 'Annual cash flow')).toBe('$17,935');
  });
  it('invalid: blank rent, rate over 30, down over 100', () => {
    expect(errors(cocConfig, { rent: '' }).rent).toMatch(/Enter/);
    expect(errors(cocConfig, { rate: '45' }).rate).toMatch(/more than 30/);
    expect(errors(cocConfig, { down: '101' }).down).toMatch(/more than 100/);
    expect(errors(cocConfig, { term: '7' }).term).toMatch(/Pick/);
  });
});

describe('brrrr-calculator config', () => {
  it('defaults: $17,500 left in, $182,500 back', () => {
    const o = out(brrrrConfig);
    expect(o.hero.value).toBe('$17,500');
    expect(stat(o, 'Cash out at refinance')).toBe('$182,500');
    expect(stat(o, 'Cash-on-cash after refinance')).toBe('10.84%');
  });
  it('boundary: a high appraisal leaves $0 in and an infinite return', () => {
    const o = out(brrrrConfig, { arv: '280000' });
    expect(o.hero.value).toBe('$0');
    expect(stat(o, 'Cash-on-cash after refinance')).toBe('Infinite');
    expect(o.summary).toMatch(/infinite/);
  });
  it('boundary: a low appraisal means bringing cash to the refinance', () => {
    const o = out(brrrrConfig, { loan1: '180000', arv: '200000' });
    expect(stat(o, 'Cash to bring to the refinance')).toBe('$35,000');
  });
  it('invalid: purchase loan above project cost, zero ARV, LTV over 100', () => {
    expect(errors(brrrrConfig, { loan1: '250000' }).loan1).toMatch(/can't be more than/);
    expect(errors(brrrrConfig, { arv: '0' }).arv).toMatch(/greater than 0/);
    expect(errors(brrrrConfig, { ltv: '110' }).ltv).toMatch(/more than 100/);
  });
});

describe('house-hacking-calculator config', () => {
  it('defaults: $1,331/mo housing cost, $469/mo saved', () => {
    const o = out(houseHackConfig);
    expect(o.hero.value).toBe('$1,331/mo');
    expect(stat(o, 'Savings vs current housing')).toBe('$469/mo');
    expect(stat(o, 'Cash flow if you move out')).toBe('$4/mo');
  });
  it('boundary: a fourplex can push housing cost below zero', () => {
    const o = out(houseHackConfig, { units: '4' });
    expect(o.hero.value.startsWith('-')).toBe(true);
    expect(o.summary).toMatch(/cover your whole payment/);
  });
  it('invalid: 5 units, negative MI, zero rent', () => {
    expect(errors(houseHackConfig, { units: '5' }).units).toMatch(/Pick/);
    expect(errors(houseHackConfig, { mi: '-10' }).mi).toMatch(/negative/);
    expect(errors(houseHackConfig, { rent: '0' }).rent).toMatch(/greater than 0/);
  });
});

describe('rental-property-calculator config', () => {
  it('defaults: $247/mo, DSCR 1.20, GRM 8.68, fails the 1% rule', () => {
    const o = out(rentalConfig);
    expect(o.hero.value).toBe('$247/mo');
    expect(stat(o, 'Cap rate')).toBe('7.17%');
    expect(stat(o, 'Cash-on-cash return')).toBe('3.95%');
    expect(stat(o, 'DSCR')).toBe('1.20');
    expect(stat(o, 'Gross rent multiplier')).toBe('8.68');
    expect(stat(o, '1% rule')).toBe('0.96%');
  });
  it('the projection table has 30 rows or fewer', () => {
    const o = out(rentalConfig);
    expect(o.table?.rows.length).toBe(30);
    expect(o.table!.rows.length).toBeLessThanOrEqual(60);
  });
  it('boundary: negative year-one cash flow reports when it turns positive', () => {
    const o = out(rentalConfig, { rate: '9' });
    expect(o.hero.value.startsWith('-')).toBe(true);
    expect(o.summary).toMatch(/turns positive in year \d+/);
  });
  it('invalid: growth over 20, blank price', () => {
    expect(errors(rentalConfig, { rentGrowth: '25' }).rentGrowth).toMatch(/more than 20/);
    expect(errors(rentalConfig, { price: '' }).price).toMatch(/Enter/);
  });
});
