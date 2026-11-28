/**
 * Hourly, weekly, monthly and yearly pay conversions.
 * Pure functions, no DOM, no Date. Figures come from lib/data/tax-2026-*.ts (tax year 2026).
 */
import { FLSA_OVERTIME_2026 } from '../data/tax-2026-overtime';

/* ------------------------------------------------------------------ */
/* Hourly <-> salary                                                   */
/* ------------------------------------------------------------------ */

export type PayPer = 'hour' | 'week' | 'biweek' | 'semimonth' | 'month' | 'year';
export const PERIODS_PER_YEAR: Record<Exclude<PayPer, 'hour'>, number> = { week: 52, biweek: 26, semimonth: 24, month: 12, year: 1 };

export interface PayConvertInput {
  amount: number;
  per: PayPer;
  hoursPerWeek: number;
  weeksWorked: number;
  ptoDays: number;
  otHoursPerWeek: number;
}

export function payConversions(i: PayConvertInput) {
  const hoursPerDay = i.hoursPerWeek / 5;
  const paidHours = i.hoursPerWeek * i.weeksWorked + i.ptoDays * hoursPerDay;
  const otHours = i.otHoursPerWeek * i.weeksWorked;
  const equivHours = paidHours + FLSA_OVERTIME_2026.value.multiplier * otHours;
  let rate: number;
  let annual: number;
  if (i.per === 'hour') {
    rate = i.amount;
    annual = rate * equivHours;
  } else {
    annual = i.amount * PERIODS_PER_YEAR[i.per];
    rate = equivHours > 0 ? annual / equivHours : 0;
  }
  return {
    rate,
    annual,
    month: annual / 12,
    semimonth: annual / 24,
    biweek: annual / 26,
    week: annual / 52,
    paidHours,
    otHours,
    otPay: rate * FLSA_OVERTIME_2026.value.multiplier * otHours,
    ptoPay: rate * i.ptoDays * hoursPerDay,
  };
}
