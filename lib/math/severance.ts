/**
 * Severance math. Pure functions, no I/O.
 * Rates and caps come from lib/data/legal-severance-2026.ts.
 */
import { FICA_2026, SUPPLEMENTAL_WITHHOLDING } from '../data/legal-severance-2026';

/* ============================== Severance ============================== */

export type PartialYears = 'prorate' | 'down' | 'up';

export interface SeveranceInput {
  annualPay: number;
  years: number;
  weeksPerYear: number;
  partial: PartialYears;
  minWeeks: number;
  /** 0 = no cap */
  maxWeeks: number;
  ptoHours: number;
  benefitMonths: number;
  benefitMonthly: number;
  /** Wages this employer already paid you this calendar year. */
  ytdWages: number;
  stateRatePct: number;
}

export interface Withholding {
  federal: number;
  socialSecurity: number;
  medicare: number;
  additionalMedicare: number;
  state: number;
  total: number;
}

export interface SeveranceResult {
  creditedYears: number;
  formulaWeeks: number;
  weeks: number;
  limitedBy: 'min' | 'max' | null;
  weeklyPay: number;
  hourlyPay: number;
  severancePay: number;
  ptoPay: number;
  cashTotal: number;
  benefitsValue: number;
  packageValue: number;
  withholding: Withholding;
  netCash: number;
}

/** Hours in a full-time work year (40 x 52), used to turn salary into an hourly PTO rate. */
export const WORK_HOURS_PER_YEAR = 2080;

export function creditedYears(years: number, partial: PartialYears): number {
  if (partial === 'down') return Math.floor(years + 1e-9);
  if (partial === 'up') return Math.ceil(years - 1e-9);
  return years;
}

export function severanceWeeks(
  years: number,
  weeksPerYear: number,
  partial: PartialYears,
  minWeeks: number,
  maxWeeks: number,
): { credited: number; formula: number; weeks: number; limitedBy: 'min' | 'max' | null } {
  const credited = creditedYears(years, partial);
  const formula = credited * weeksPerYear;
  if (maxWeeks > 0 && formula > maxWeeks) return { credited, formula, weeks: maxWeeks, limitedBy: 'max' };
  if (formula < minWeeks) return { credited, formula, weeks: minWeeks, limitedBy: 'min' };
  return { credited, formula, weeks: formula, limitedBy: null };
}

/**
 * Withholding on a supplemental payment under IRS Pub. 15 (2026), flat-rate method.
 * Assumes no other supplemental wages earlier this year (the $1 million test counts them all).
 */
export function supplementalWithholding(amount: number, ytdWages: number, stateRatePct: number): Withholding {
  const S = SUPPLEMENTAL_WITHHOLDING.value;
  const F = FICA_2026.value;
  const federal = Math.min(amount, S.millionThreshold) * S.flatRate + Math.max(0, amount - S.millionThreshold) * S.overMillionRate;
  const ssRoom = Math.max(0, F.socialSecurityWageBase - ytdWages);
  const socialSecurity = Math.min(amount, ssRoom) * F.socialSecurityRate;
  const medicare = amount * F.medicareRate;
  const over = Math.max(0, ytdWages + amount - Math.max(F.additionalMedicareThreshold, ytdWages));
  const additionalMedicare = over * F.additionalMedicareRate;
  const state = (amount * stateRatePct) / 100;
  return { federal, socialSecurity, medicare, additionalMedicare, state, total: federal + socialSecurity + medicare + additionalMedicare + state };
}

export function severance(i: SeveranceInput): SeveranceResult | { error: string; field: string } {
  if (i.maxWeeks > 0 && i.minWeeks > i.maxWeeks) {
    return { error: 'Minimum weeks is higher than the maximum. Lower the minimum or raise the cap.', field: 'maxWeeks' };
  }
  const w = severanceWeeks(i.years, i.weeksPerYear, i.partial, i.minWeeks, i.maxWeeks);
  const weeklyPay = i.annualPay / 52;
  const hourlyPay = i.annualPay / WORK_HOURS_PER_YEAR;
  const severancePay = w.weeks * weeklyPay;
  const ptoPay = i.ptoHours * hourlyPay;
  const cashTotal = severancePay + ptoPay;
  const benefitsValue = i.benefitMonths * i.benefitMonthly;
  const withholding = supplementalWithholding(cashTotal, i.ytdWages, i.stateRatePct);
  return {
    creditedYears: w.credited,
    formulaWeeks: w.formula,
    weeks: w.weeks,
    limitedBy: w.limitedBy,
    weeklyPay,
    hourlyPay,
    severancePay,
    ptoPay,
    cashTotal,
    benefitsValue,
    packageValue: cashTotal + benefitsValue,
    withholding,
    netCash: cashTotal - withholding.total,
  };
}

