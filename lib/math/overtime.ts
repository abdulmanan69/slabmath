/**
 * Weekly overtime under federal and state daily rules.
 * Pure functions, no DOM, no Date. Figures come from lib/data/tax-2026-*.ts (tax year 2026).
 */
import { AK_OVERTIME_2026, CA_OVERTIME_2026, CO_OVERTIME_2026, FLSA_OVERTIME_2026, NV_OVERTIME_2026 } from '../data/tax-2026-overtime';
import { pos } from './tax-core';

/* ------------------------------------------------------------------ */
/* Overtime                                                            */
/* ------------------------------------------------------------------ */

export type OvertimeState = 'federal' | 'CA' | 'AK' | 'NV' | 'CO';

export interface OvertimeResult {
  total: number;
  regular: number;
  ot15: number;
  ot2: number;
  pay: number;
  regularPay: number;
  overtimePay: number;
  /** Which rule set actually applied (NV falls back to federal at $18.00/hr or more). */
  applied: OvertimeState;
  seventhDay: boolean;
  /** Half-time premium on hours over 40 a week: the FLSA-required part. */
  flsaPremium: number;
  /** Pay under the federal rule alone, for comparison. */
  federalPay: number;
}

function federalSplit(total: number) {
  const ot15 = pos(total - FLSA_OVERTIME_2026.value.weeklyOver);
  return { regular: total - ot15, ot15, ot2: 0 };
}

/** Daily-then-weekly rule (CA, AK, NV): hours already paid as daily overtime don't count again toward 40. */
function dailyThenWeekly(days: number[], dailyOver: number, doubleOver: number | null, seventh: boolean) {
  let regular = 0;
  let ot15 = 0;
  let ot2 = 0;
  days.forEach((h, idx) => {
    if (seventh && idx === 6) {
      const first = CA_OVERTIME_2026.value.seventhDayFirstHoursAt15;
      ot15 += Math.min(h, first);
      ot2 += pos(h - first);
      return;
    }
    regular += Math.min(h, dailyOver);
    if (doubleOver === null) {
      ot15 += pos(h - dailyOver);
    } else {
      ot15 += pos(Math.min(h, doubleOver) - dailyOver);
      ot2 += pos(h - doubleOver);
    }
  });
  const weekly = pos(regular - FLSA_OVERTIME_2026.value.weeklyOver);
  return { regular: regular - weekly, ot15: ot15 + weekly, ot2 };
}

/**
 * One workweek of overtime. `days` are consecutive workweek days (up to 7).
 * If `weeklyTotal` > 0 it replaces the days, and only weekly rules can apply.
 */
export function overtimeWeek(rate: number, days: number[], state: OvertimeState, weeklyTotal = 0): OvertimeResult {
  const byTotal = weeklyTotal > 0;
  const total = byTotal ? weeklyTotal : days.reduce((a, b) => a + b, 0);
  let applied: OvertimeState = state;
  if (state === 'NV' && rate >= NV_OVERTIME_2026.value.dailyOnlyBelowRate) applied = 'federal';
  if (byTotal) applied = 'federal';

  const seventh = applied === 'CA' && days.length === 7 && days.every((h) => h > 0);
  let split: { regular: number; ot15: number; ot2: number };
  if (applied === 'CA') {
    split = dailyThenWeekly(days, CA_OVERTIME_2026.value.dailyOver, CA_OVERTIME_2026.value.dailyDoubleOver, seventh);
  } else if (applied === 'AK') {
    split = dailyThenWeekly(days, AK_OVERTIME_2026.value.dailyOver, null, false);
  } else if (applied === 'NV') {
    split = dailyThenWeekly(days, NV_OVERTIME_2026.value.dailyOver, null, false);
  } else if (applied === 'CO') {
    // Rule 4.1.2: whichever of the weekly or daily counts pays more. Both are 1.5x, so take the larger.
    const daily = days.reduce((a, h) => a + pos(h - CO_OVERTIME_2026.value.dailyOver), 0);
    const weekly = pos(total - CO_OVERTIME_2026.value.weeklyOver);
    const ot15 = Math.max(daily, weekly);
    split = { regular: total - ot15, ot15, ot2: 0 };
  } else {
    split = federalSplit(total);
  }
  const m = FLSA_OVERTIME_2026.value.multiplier;
  const regularPay = split.regular * rate;
  const overtimePay = split.ot15 * rate * m + split.ot2 * rate * 2;
  const fed = federalSplit(total);
  return {
    total,
    ...split,
    pay: regularPay + overtimePay,
    regularPay,
    overtimePay,
    applied,
    seventhDay: seventh,
    flsaPremium: fed.ot15 * rate * (m - 1),
    federalPay: fed.regular * rate + fed.ot15 * rate * m,
  };
}
