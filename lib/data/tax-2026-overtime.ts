/**
 * Overtime rules in force for 2026. One module = one year (2026).
 * Federal FLSA weekly overtime plus the four states with daily overtime for most
 * private employees (per the DOL state table): California, Alaska, Nevada, Colorado.
 * Every other state follows the federal 40-hour weekly rule in this calculator.
 */
import { sourced } from './sourced';

const R = '2026-11-28';

export const FLSA_OVERTIME_2026 = sourced({
  value: { weeklyOver: 40, multiplier: 1.5, dailyRule: false, doubleTime: false },
  year: 2026,
  source: 'US DOL Wage and Hour Division, Overtime pay: 1.5x the regular rate over 40 hours in a workweek',
  sourceUrl: 'https://www.dol.gov/agencies/whd/overtime',
  reviewedOn: R,
  note: 'FLSA has no daily overtime and no double-time requirement: https://www.dol.gov/agencies/whd/flsa/faq',
});

export const CA_OVERTIME_2026 = sourced({
  value: { dailyOver: 8, dailyDoubleOver: 12, weeklyOver: 40, seventhDayFirstHoursAt15: 8 },
  year: 2026,
  source: 'California DIR, Labor Commissioner, Overtime FAQ',
  sourceUrl: 'https://www.dir.ca.gov/dlse/faq_overtime.htm',
  reviewedOn: R,
  note: '1.5x over 8 to 12 hours a day and over 40 a week; 2x over 12 a day; 7th consecutive day: first 8 at 1.5x, over 8 at 2x. Alternative workweek schedules differ.',
});

export const AK_OVERTIME_2026 = sourced({
  value: { dailyOver: 8, weeklyOver: 40, minEmployees: 4 },
  year: 2026,
  source: 'Alaska Statutes 23.10.060, overtime compensation',
  sourceUrl: 'https://www.akleg.gov/basis/statutes.asp?media=print&secStart=23.10.060&secEnd=23.10.060',
  reviewedOn: R,
  note: 'Does not apply to employers with fewer than 4 employees. Weekly hours exclude hours already paid as daily overtime.',
});

export const NV_OVERTIME_2026 = sourced({
  value: { dailyOver: 8, weeklyOver: 40, dailyOnlyBelowRate: 18, minimumWage: 12 },
  year: 2026,
  source: 'Nevada Labor Commissioner, Annual Bulletin: Daily Overtime (effective July 1, 2026)',
  sourceUrl: 'https://labor.nv.gov/uploadedFiles/labornvgov/content/Employer/26.06.29%20Annual%20Bulletin%20-%20Daily%20Overtime.pdf',
  reviewedOn: R,
  note: 'Daily overtime (over 8 hours in a 24-hour period) applies only to employees earning less than $18.00 an hour (1.5x the $12.00 minimum wage).',
});

export const CO_OVERTIME_2026 = sourced({
  value: { dailyOver: 12, consecutiveOver: 12, weeklyOver: 40 },
  year: 2026,
  source: 'Colorado CDLE, COMPS Order #40 (7 CCR 1103-1), Rule 4.1, effective February 1, 2026',
  sourceUrl: 'https://cdle.colorado.gov/sites/cdle/files/adopted_2026_comps_order_%2340_7_ccr_1103-1_12.8.25.docx',
  reviewedOn: R,
  note: '1.5x over 40 a week, over 12 in a workday, or over 12 consecutive hours, whichever pays more.',
});

/** One Big Beautiful Bill Act deduction for qualified overtime (the FLSA-required half-time premium), 2025-2028. */
export const OVERTIME_DEDUCTION_2026 = sourced({
  value: { max: 12_500, maxJoint: 25_000, phaseOutStart: 150_000, phaseOutStartJoint: 300_000, firstYear: 2025, lastYear: 2028 },
  year: 2026,
  source: 'IRS, One Big Beautiful Bill Act: tax deductions for working Americans and seniors',
  sourceUrl: 'https://www.irs.gov/newsroom/one-big-beautiful-bill-act-tax-deductions-for-working-americans-and-seniors',
  reviewedOn: R,
  note: 'Only the half portion of FLSA-required time-and-a-half counts: https://www.irs.gov/newsroom/one-big-beautiful-bill-how-to-take-advantage-of-no-tax-on-tips-and-overtime',
});
