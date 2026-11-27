/**
 * Rental property math. Pure functions, no DOM, no React.
 * Percent inputs are percent numbers (7 means 7%), money is US dollars,
 * rent and HOA/utilities are monthly, taxes and insurance are annual.
 * Operating-expense percentages (management, maintenance, capex) apply to
 * collected rent: gross rent plus other income, minus vacancy.
 */

const MONTHS_PER_YEAR = 12;

/** Monthly principal-and-interest payment on a fully amortizing loan. */
export function mortgagePayment(principal: number, ratePct: number, years: number): number {
  if (principal <= 0 || years <= 0) return 0;
  const n = years * MONTHS_PER_YEAR;
  const r = ratePct / 100 / MONTHS_PER_YEAR;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - (1 + r) ** -n);
}

/** Loan balance left after `monthsPaid` regular payments. Never below 0. */
export function loanBalance(principal: number, ratePct: number, years: number, monthsPaid: number): number {
  if (principal <= 0 || years <= 0) return 0;
  const n = years * MONTHS_PER_YEAR;
  if (monthsPaid >= n) return 0;
  if (monthsPaid <= 0) return principal;
  const r = ratePct / 100 / MONTHS_PER_YEAR;
  const pmt = mortgagePayment(principal, ratePct, years);
  const bal = r === 0 ? principal - pmt * monthsPaid : principal * (1 + r) ** monthsPaid - (pmt * ((1 + r) ** monthsPaid - 1)) / r;
  return bal > 1e-6 ? bal : 0;
}

/** Total payments made in loan year `year` (1-based). 0 once the loan is paid off. */
export function annualDebtService(principal: number, ratePct: number, years: number, year = 1): number {
  const n = years * MONTHS_PER_YEAR;
  const first = (year - 1) * MONTHS_PER_YEAR;
  const months = Math.max(0, Math.min(MONTHS_PER_YEAR, n - first));
  return mortgagePayment(principal, ratePct, years) * months;
}

export interface OperatingInputs {
  monthlyRent: number;
  otherMonthlyIncome?: number;
  vacancyPct: number;
  taxesAnnual: number;
  insuranceAnnual: number;
  /** Percent of collected rent. */
  managementPct: number;
  /** Percent of collected rent. */
  maintenancePct: number;
  /** Capital-expenditure reserve, percent of collected rent. */
  capexPct: number;
  hoaMonthly?: number;
  utilitiesMonthly?: number;
}

/** Annual operating statement, top line to NOI. */
export interface OperatingStatement {
  grossRent: number;
  otherIncome: number;
  vacancyLoss: number;
  /** Effective gross income: rent + other income - vacancy. */
  effectiveGross: number;
  taxes: number;
  insurance: number;
  management: number;
  maintenance: number;
  capex: number;
  hoa: number;
  utilities: number;
  totalExpenses: number;
  noi: number;
}

export function operatingStatement(i: OperatingInputs): OperatingStatement {
  const grossRent = i.monthlyRent * MONTHS_PER_YEAR;
  const otherIncome = (i.otherMonthlyIncome ?? 0) * MONTHS_PER_YEAR;
  const vacancyLoss = (grossRent + otherIncome) * (i.vacancyPct / 100);
  const effectiveGross = grossRent + otherIncome - vacancyLoss;
  const management = effectiveGross * (i.managementPct / 100);
  const maintenance = effectiveGross * (i.maintenancePct / 100);
  const capex = effectiveGross * (i.capexPct / 100);
  const hoa = (i.hoaMonthly ?? 0) * MONTHS_PER_YEAR;
  const utilities = (i.utilitiesMonthly ?? 0) * MONTHS_PER_YEAR;
  const totalExpenses = i.taxesAnnual + i.insuranceAnnual + management + maintenance + capex + hoa + utilities;
  return {
    grossRent,
    otherIncome,
    vacancyLoss,
    effectiveGross,
    taxes: i.taxesAnnual,
    insurance: i.insuranceAnnual,
    management,
    maintenance,
    capex,
    hoa,
    utilities,
    totalExpenses,
    noi: effectiveGross - totalExpenses,
  };
}

/** Annual net operating income: collected income minus operating expenses. No mortgage, no depreciation, no income tax. */
export function noi(i: OperatingInputs): number {
  return operatingStatement(i).noi;
}

/** Cap rate in percent: annual NOI / price or value. */
export function capRate(annualNoi: number, value: number): number {
  if (value <= 0) return Number.NaN;
  return (annualNoi / value) * 100;
}

/** Price that produces `capRatePct` on this NOI. */
export function valueAtCapRate(annualNoi: number, capRatePct: number): number {
  if (capRatePct <= 0) return Number.NaN;
  return annualNoi / (capRatePct / 100);
}

/**
 * Cash-on-cash return in percent: annual pre-tax cash flow / cash invested.
 * With no cash left in the deal, positive cash flow is an infinite return.
 */
export function cashOnCash(annualCashFlow: number, cashInvested: number): number {
  if (cashInvested <= 0) {
    if (annualCashFlow > 0) return Number.POSITIVE_INFINITY;
    if (annualCashFlow < 0) return Number.NEGATIVE_INFINITY;
    return 0;
  }
  return (annualCashFlow / cashInvested) * 100;
}

/** Debt service coverage ratio: NOI / annual debt service. Infinite with no loan. */
export function dscr(annualNoi: number, debtServiceAnnual: number): number {
  if (debtServiceAnnual <= 0) return Number.POSITIVE_INFINITY;
  return annualNoi / debtServiceAnnual;
}

/** Gross rent multiplier: price / annual gross rent. */
export function grm(price: number, annualGrossRent: number): number {
  if (annualGrossRent <= 0) return Number.POSITIVE_INFINITY;
  return price / annualGrossRent;
}

/** Monthly rent as a percent of price. The 1% rule passes at 1 or more. */
export function rentToPricePct(monthlyRent: number, price: number): number {
  if (price <= 0) return Number.NaN;
  return (monthlyRent / price) * 100;
}

/* ---------------- Cash-on-cash deal ---------------- */

export interface LoanInputs {
  price: number;
  downPct: number;
  ratePct: number;
  years: number;
}

export interface FinancedDeal {
  downPayment: number;
  loanAmount: number;
  monthlyPayment: number;
  annualDebtService: number;
}

export function financeDeal(l: LoanInputs): FinancedDeal {
  const downPayment = l.price * (l.downPct / 100);
  const loanAmount = l.price - downPayment;
  const monthlyPayment = mortgagePayment(loanAmount, l.ratePct, l.years);
  return { downPayment, loanAmount, monthlyPayment, annualDebtService: monthlyPayment * MONTHS_PER_YEAR };
}

export interface RentalDealInputs extends LoanInputs, OperatingInputs {
  closingCosts: number;
  rehab: number;
}

export interface RentalDeal extends FinancedDeal {
  ops: OperatingStatement;
  cashInvested: number;
  annualCashFlow: number;
  monthlyCashFlow: number;
  capRatePct: number;
  cashOnCashPct: number;
  dscr: number;
  grm: number;
  rentToPricePct: number;
  /** Occupancy needed to cover expenses and the mortgage, percent of gross potential income. */
  breakEvenOccupancyPct: number;
}

export function rentalDeal(i: RentalDealInputs): RentalDeal {
  const fin = financeDeal(i);
  const ops = operatingStatement(i);
  const cashInvested = fin.downPayment + i.closingCosts + i.rehab;
  const annualCashFlow = ops.noi - fin.annualDebtService;
  const potential = ops.grossRent + ops.otherIncome;
  return {
    ...fin,
    ops,
    cashInvested,
    annualCashFlow,
    monthlyCashFlow: annualCashFlow / MONTHS_PER_YEAR,
    capRatePct: capRate(ops.noi, i.price),
    cashOnCashPct: cashOnCash(annualCashFlow, cashInvested),
    dscr: dscr(ops.noi, fin.annualDebtService),
    grm: grm(i.price, ops.grossRent),
    rentToPricePct: rentToPricePct(i.monthlyRent, i.price),
    breakEvenOccupancyPct: potential > 0 ? ((ops.totalExpenses + fin.annualDebtService) / potential) * 100 : Number.POSITIVE_INFINITY,
  };
}

/* ---------------- 30-year projection ---------------- */

export interface ProjectionInputs extends RentalDealInputs {
  rentGrowthPct: number;
  expenseGrowthPct: number;
  appreciationPct: number;
  /** Years to project. Default 30. */
  horizon?: number;
}

export interface ProjectionYear {
  year: number;
  noi: number;
  debtService: number;
  cashFlow: number;
  cumulativeCashFlow: number;
  loanBalance: number;
  value: number;
  equity: number;
}

/**
 * Year-by-year cash flow and equity. Rent, other income and the percentage
 * expenses grow with rent. Taxes, insurance, HOA and utilities grow with
 * expenses. Value grows from the purchase price. One row per year.
 */
export function rentalProjection(i: ProjectionInputs): ProjectionYear[] {
  const fin = financeDeal(i);
  const horizon = i.horizon ?? 30;
  const rows: ProjectionYear[] = [];
  let cumulative = 0;
  for (let y = 1; y <= horizon; y++) {
    const rg = (1 + i.rentGrowthPct / 100) ** (y - 1);
    const eg = (1 + i.expenseGrowthPct / 100) ** (y - 1);
    const ops = operatingStatement({
      ...i,
      monthlyRent: i.monthlyRent * rg,
      otherMonthlyIncome: (i.otherMonthlyIncome ?? 0) * rg,
      taxesAnnual: i.taxesAnnual * eg,
      insuranceAnnual: i.insuranceAnnual * eg,
      hoaMonthly: (i.hoaMonthly ?? 0) * eg,
      utilitiesMonthly: (i.utilitiesMonthly ?? 0) * eg,
    });
    const debtService = annualDebtService(fin.loanAmount, i.ratePct, i.years, y);
    const cashFlow = ops.noi - debtService;
    cumulative += cashFlow;
    const balance = loanBalance(fin.loanAmount, i.ratePct, i.years, y * MONTHS_PER_YEAR);
    const value = i.price * (1 + i.appreciationPct / 100) ** y;
    rows.push({
      year: y,
      noi: ops.noi,
      debtService,
      cashFlow,
      cumulativeCashFlow: cumulative,
      loanBalance: balance,
      value,
      equity: value - balance,
    });
  }
  return rows;
}

/* ---------------- BRRRR ---------------- */

export interface BrrrrInputs extends OperatingInputs {
  purchasePrice: number;
  purchaseClosing: number;
  rehab: number;
  holdingCosts: number;
  /** Hard-money or other purchase/rehab loan, paid off by the refinance. 0 for an all-cash buy. */
  purchaseLoan: number;
  arv: number;
  refiLtvPct: number;
  refiClosing: number;
  refiRatePct: number;
  refiYears: number;
}

export interface BrrrrResult {
  allInCost: number;
  /** Cash you put in before the refinance. */
  cashIn: number;
  newLoan: number;
  /** Refinance proceeds after closing costs and the purchase-loan payoff. Negative means you bring cash to the refi. */
  cashOut: number;
  /** cashIn - cashOut. Zero or less means all your cash came back. */
  cashLeftIn: number;
  allInPctOfArv: number;
  equityAfterRefi: number;
  newMonthlyPayment: number;
  ops: OperatingStatement;
  annualCashFlow: number;
  monthlyCashFlow: number;
  cashOnCashPct: number;
  dscr: number;
}

export function brrrr(i: BrrrrInputs): BrrrrResult {
  const allInCost = i.purchasePrice + i.purchaseClosing + i.rehab + i.holdingCosts;
  const cashIn = allInCost - i.purchaseLoan;
  const newLoan = i.arv * (i.refiLtvPct / 100);
  const cashOut = newLoan - i.refiClosing - i.purchaseLoan;
  const cashLeftIn = cashIn - cashOut;
  const newMonthlyPayment = mortgagePayment(newLoan, i.refiRatePct, i.refiYears);
  const ops = operatingStatement(i);
  const debt = newMonthlyPayment * MONTHS_PER_YEAR;
  const annualCashFlow = ops.noi - debt;
  return {
    allInCost,
    cashIn,
    newLoan,
    cashOut,
    cashLeftIn,
    allInPctOfArv: i.arv > 0 ? (allInCost / i.arv) * 100 : Number.NaN,
    equityAfterRefi: i.arv - newLoan,
    newMonthlyPayment,
    ops,
    annualCashFlow,
    monthlyCashFlow: annualCashFlow / MONTHS_PER_YEAR,
    cashOnCashPct: cashOnCash(annualCashFlow, cashLeftIn),
    dscr: dscr(ops.noi, debt),
  };
}

/* ---------------- House hacking ---------------- */

export interface HouseHackInputs extends LoanInputs {
  /** Total units, 2 to 4. The owner lives in one. */
  units: number;
  /** Market rent for each unit you rent out. */
  rentPerUnit: number;
  /** Market rent for your own unit once you move out. */
  ownUnitRent: number;
  vacancyPct: number;
  taxesAnnual: number;
  insuranceAnnual: number;
  mortgageInsuranceMonthly: number;
  /** Repairs and capex reserve, percent of collected rent. */
  reservesPct: number;
  /** Management fee once you move out, percent of collected rent. */
  managementPct: number;
  /** HOA and owner-paid utilities, monthly. */
  otherMonthly: number;
  closingCosts: number;
  currentHousingCost: number;
}

export interface HouseHackResult extends FinancedDeal {
  /** Principal, interest, taxes, insurance and mortgage insurance, monthly. */
  pitiMonthly: number;
  rentedUnits: number;
  grossRentMonthly: number;
  /** Rent from the other units after vacancy and reserves, monthly. */
  netRentMonthly: number;
  /** What living there costs you each month after the tenants pay their share. */
  effectiveHousingCost: number;
  savingsVsCurrent: number;
  /** Share of PITI covered by net rent, percent. */
  pitiCoveredPct: number;
  /** Monthly cash flow if you move out and rent every unit with a manager. */
  moveOutCashFlow: number;
  moveOutNoi: number;
  cashToClose: number;
}

export function houseHack(i: HouseHackInputs): HouseHackResult {
  const fin = financeDeal(i);
  const rentedUnits = i.units - 1;
  const taxIns = (i.taxesAnnual + i.insuranceAnnual) / MONTHS_PER_YEAR;
  const pitiMonthly = fin.monthlyPayment + taxIns + i.mortgageInsuranceMonthly;

  const grossRentMonthly = i.rentPerUnit * rentedUnits;
  const collected = grossRentMonthly * (1 - i.vacancyPct / 100);
  const netRentMonthly = collected * (1 - i.reservesPct / 100);
  const effectiveHousingCost = pitiMonthly + i.otherMonthly - netRentMonthly;

  const allGross = grossRentMonthly + i.ownUnitRent;
  const allCollected = allGross * (1 - i.vacancyPct / 100);
  const moveOutOpex = taxIns + i.otherMonthly + allCollected * ((i.reservesPct + i.managementPct) / 100);
  const moveOutNoiMonthly = allCollected - moveOutOpex;
  const moveOutCashFlow = moveOutNoiMonthly - fin.monthlyPayment - i.mortgageInsuranceMonthly;

  return {
    ...fin,
    pitiMonthly,
    rentedUnits,
    grossRentMonthly,
    netRentMonthly,
    effectiveHousingCost,
    savingsVsCurrent: i.currentHousingCost - effectiveHousingCost,
    pitiCoveredPct: pitiMonthly > 0 ? (netRentMonthly / pitiMonthly) * 100 : Number.POSITIVE_INFINITY,
    moveOutCashFlow,
    moveOutNoi: moveOutNoiMonthly * MONTHS_PER_YEAR,
    cashToClose: fin.downPayment + i.closingCosts,
  };
}
