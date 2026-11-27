/**
 * Trucking math: cost per mile, fuel surcharge and freight rate.
 * Pure functions. Inputs are assumed validated by the config (lib/validate.ts);
 * these functions still refuse impossible inputs by throwing RangeError.
 */
import { ceilTo } from '../concrete';

/** Rates you quote round up to the next cent, so a quote never lands under cost. */
export const quoteUp = (perMile: number): number => ceilTo(perMile, 0.01);

function need(ok: boolean, msg: string): void {
  if (!ok) throw new RangeError(msg);
}

/* ------------------------------------------------------------------ */
/* Cost per mile                                                       */
/* ------------------------------------------------------------------ */

export interface CostPerMileInput {
  /** Sum of fixed monthly costs: truck and trailer payments, insurance, permits, ELD, parking. */
  fixedMonthly: number;
  /** All miles per month, loaded and empty. */
  milesPerMonth: number;
  /** Empty miles as a percent of all miles. */
  deadheadPct: number;
  mpg: number;
  dieselPrice: number;
  maintPerMile: number;
  tiresPerMile: number;
  tollsMonthly: number;
  /** Hired driver pay per mile. 0 if you drive. */
  driverPayPerMile: number;
  /** What you pay yourself each month. 0 to see profit before your pay. */
  ownerPayMonthly: number;
  /** Profit margin on revenue, after all costs and your pay. */
  marginPct: number;
}

export interface CostPerMileResult {
  loadedMiles: number;
  fixedPerMile: number;
  fuelPerMile: number;
  maintPerMile: number;
  tiresPerMile: number;
  tollsPerMile: number;
  driverPayPerMile: number;
  ownerPayPerMile: number;
  /** Fuel, maintenance, tires, tolls and hired driver pay, per mile. */
  variablePerMile: number;
  /** Everything except your own pay, per mile. */
  operatingPerMile: number;
  /** Everything including your own pay, per mile across all miles. */
  costPerMile: number;
  monthlyFuel: number;
  monthlyCost: number;
  /** Rate per loaded mile that covers every cost and your pay (exact). */
  breakEvenLoaded: number;
  /** Rate per loaded mile that covers costs but not your pay (exact). */
  breakEvenLoadedBeforePay: number;
  /** Rate per loaded mile that also earns the margin (exact). */
  targetLoaded: number;
  /** Quotes: rounded up to the cent. */
  breakEvenQuote: number;
  targetQuote: number;
  monthlyRevenueAtTarget: number;
  monthlyProfitAtTarget: number;
}

export function costPerMile(i: CostPerMileInput): CostPerMileResult {
  need(i.milesPerMonth > 0, 'milesPerMonth must be > 0');
  need(i.mpg > 0, 'mpg must be > 0');
  need(i.deadheadPct >= 0 && i.deadheadPct < 100, 'deadheadPct must be 0 to under 100');
  need(i.marginPct >= 0 && i.marginPct < 100, 'marginPct must be 0 to under 100');

  const miles = i.milesPerMonth;
  const loadedMiles = miles * (1 - i.deadheadPct / 100);
  const fixedPerMile = i.fixedMonthly / miles;
  const fuelPerMile = i.dieselPrice / i.mpg;
  const tollsPerMile = i.tollsMonthly / miles;
  const ownerPayPerMile = i.ownerPayMonthly / miles;
  const variablePerMile = fuelPerMile + i.maintPerMile + i.tiresPerMile + tollsPerMile + i.driverPayPerMile;
  const operatingPerMile = fixedPerMile + variablePerMile;
  const cpm = operatingPerMile + ownerPayPerMile;
  const monthlyCost = cpm * miles;

  const breakEvenLoaded = monthlyCost / loadedMiles;
  const breakEvenLoadedBeforePay = (operatingPerMile * miles) / loadedMiles;
  const targetLoaded = breakEvenLoaded / (1 - i.marginPct / 100);
  const targetQuote = quoteUp(targetLoaded);
  const monthlyRevenueAtTarget = targetQuote * loadedMiles;

  return {
    loadedMiles,
    fixedPerMile,
    fuelPerMile,
    maintPerMile: i.maintPerMile,
    tiresPerMile: i.tiresPerMile,
    tollsPerMile,
    driverPayPerMile: i.driverPayPerMile,
    ownerPayPerMile,
    variablePerMile,
    operatingPerMile,
    costPerMile: cpm,
    monthlyFuel: fuelPerMile * miles,
    monthlyCost,
    breakEvenLoaded,
    breakEvenLoadedBeforePay,
    targetLoaded,
    breakEvenQuote: quoteUp(breakEvenLoaded),
    targetQuote,
    monthlyRevenueAtTarget,
    monthlyProfitAtTarget: monthlyRevenueAtTarget - monthlyCost,
  };
}

/* ------------------------------------------------------------------ */
/* Fuel surcharge                                                      */
/* ------------------------------------------------------------------ */

/** Standard formula: (current diesel - base price) / MPG, never below 0. */
export function fuelSurchargePerMile(currentPrice: number, basePrice: number, mpg: number): number {
  need(mpg > 0, 'mpg must be > 0');
  return Math.max(0, currentPrice - basePrice) / mpg;
}

export type SurchargeMethod = 'per-mile' | 'percent';

export interface FuelSurchargeInput {
  currentPrice: number;
  basePrice: number;
  mpg: number;
  loadedMiles: number;
  /** Linehaul rate per loaded mile before fuel. 0 if unknown. */
  linehaulPerMile: number;
  method: SurchargeMethod;
  /** Contract surcharge percent of linehaul (percent method only). */
  pct: number;
}

export interface FuelSurchargeResult {
  /** Formula surcharge per mile. */
  perMile: number;
  /** Formula surcharge for the load. */
  perLoadFormula: number;
  /** Formula surcharge as a percent of linehaul, or null without a linehaul rate. */
  pctOfLinehaul: number | null;
  linehaul: number;
  /** Percent-method surcharge for the load, or null on the per-mile method. */
  perLoadPercent: number | null;
  /** What you bill under the chosen method. */
  billed: number;
  /** Percent method minus the formula. Negative means the schedule underpays fuel. */
  gapVsFormula: number | null;
  gallons: number;
  fuelCostNow: number;
  fuelCostAtBase: number;
  belowBase: boolean;
}

export function fuelSurcharge(i: FuelSurchargeInput): FuelSurchargeResult {
  need(i.loadedMiles > 0, 'loadedMiles must be > 0');
  const perMile = fuelSurchargePerMile(i.currentPrice, i.basePrice, i.mpg);
  const perLoadFormula = perMile * i.loadedMiles;
  const linehaul = i.linehaulPerMile * i.loadedMiles;
  const pctOfLinehaul = i.linehaulPerMile > 0 ? (perMile / i.linehaulPerMile) * 100 : null;
  const perLoadPercent = i.method === 'percent' ? (i.pct / 100) * linehaul : null;
  const gallons = i.loadedMiles / i.mpg;
  return {
    perMile,
    perLoadFormula,
    pctOfLinehaul,
    linehaul,
    perLoadPercent,
    billed: perLoadPercent ?? perLoadFormula,
    gapVsFormula: perLoadPercent === null ? null : perLoadPercent - perLoadFormula,
    gallons,
    fuelCostNow: gallons * i.currentPrice,
    fuelCostAtBase: gallons * i.basePrice,
    belowBase: i.currentPrice <= i.basePrice,
  };
}

/** Surcharge per mile across a range of diesel prices, for a schedule table. */
export function surchargeSchedule(
  centerPrice: number,
  basePrice: number,
  mpg: number,
  opts: { step?: number; each?: number } = {},
): { price: number; perMile: number }[] {
  const step = opts.step ?? 0.1;
  const each = opts.each ?? 6;
  const out: { price: number; perMile: number }[] = [];
  for (let k = -each; k <= each; k++) {
    const price = Number((centerPrice + k * step).toFixed(3));
    if (price <= 0) continue;
    out.push({ price, perMile: fuelSurchargePerMile(price, basePrice, mpg) });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Freight rate                                                        */
/* ------------------------------------------------------------------ */

export interface FreightRateInput {
  loadedMiles: number;
  deadheadMiles: number;
  /** Linehaul per loaded mile. Ignored when flatRate > 0. */
  ratePerMile: number;
  /** Flat linehaul for the load. 0 to use ratePerMile. */
  flatRate: number;
  fscPerMile: number;
  extraStops: number;
  stopPay: number;
  detentionHours: number;
  detentionRate: number;
  /** Lumper and other pass-through reimbursements. In and out, no profit. */
  reimbursements: number;
  /** Your all-in cost per mile, applied to loaded and empty miles. */
  costPerMile: number;
}

export interface FreightRateResult {
  totalMiles: number;
  linehaul: number;
  /** Effective linehaul per loaded mile (equals ratePerMile unless flat). */
  linehaulPerLoadedMile: number;
  fuelSurcharge: number;
  stops: number;
  detention: number;
  accessorials: number;
  /** Revenue you earn: linehaul + fuel + accessorials. Excludes reimbursements. */
  earned: number;
  /** Everything on the invoice, reimbursements included. */
  invoiceTotal: number;
  revenuePerLoadedMile: number;
  revenuePerAllInMile: number;
  cost: number;
  profit: number;
  /** Profit as a percent of earned revenue. */
  marginPct: number;
  profitPerAllInMile: number;
  /** Linehaul per loaded mile that breaks even, with fuel and accessorials as entered (exact, can be <= 0). */
  breakEvenLinehaulPerMile: number;
  /** Earned revenue that breaks even. */
  breakEvenRevenue: number;
  deadheadPct: number;
}

export function freightRate(i: FreightRateInput): FreightRateResult {
  need(i.loadedMiles > 0, 'loadedMiles must be > 0');
  need(i.deadheadMiles >= 0, 'deadheadMiles must be >= 0');
  const totalMiles = i.loadedMiles + i.deadheadMiles;
  const linehaul = i.flatRate > 0 ? i.flatRate : i.ratePerMile * i.loadedMiles;
  const fuel = i.fscPerMile * i.loadedMiles;
  const stops = i.extraStops * i.stopPay;
  const detention = i.detentionHours * i.detentionRate;
  const accessorials = stops + detention;
  const earned = linehaul + fuel + accessorials;
  const cost = i.costPerMile * totalMiles;
  const profit = earned - cost;
  return {
    totalMiles,
    linehaul,
    linehaulPerLoadedMile: linehaul / i.loadedMiles,
    fuelSurcharge: fuel,
    stops,
    detention,
    accessorials,
    earned,
    invoiceTotal: earned + i.reimbursements,
    revenuePerLoadedMile: earned / i.loadedMiles,
    revenuePerAllInMile: earned / totalMiles,
    cost,
    profit,
    marginPct: earned > 0 ? (profit / earned) * 100 : 0,
    profitPerAllInMile: profit / totalMiles,
    breakEvenLinehaulPerMile: (cost - fuel - accessorials) / i.loadedMiles,
    breakEvenRevenue: cost,
    deadheadPct: (i.deadheadMiles / totalMiles) * 100,
  };
}
