/**
 * Health FSA figures for plan years beginning in 2026.
 * Every value checked against the primary source on reviewedOn.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

/** Salary reduction limit and maximum carryover. */
export const FSA_LIMITS_2026 = sourced({
  value: { salaryReduction: 3400, maxCarryover: 680 },
  year: 2026,
  source: 'IRS Rev. Proc. 2025-32, section 4.15 (cafeteria plans)',
  sourceUrl: 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf',
  reviewedOn: REVIEWED,
});

/** Grace period length, and the rule that a plan can't offer both a grace period and a carryover. */
export const FSA_RULES_2026 = sourced({
  value: { gracePeriodMonths: 2.5, carryoverAndGraceBothAllowed: false },
  year: 2026,
  source: 'IRS Pub. 969, Flexible Spending Arrangements (FSAs): grace period and carryover',
  sourceUrl: 'https://www.irs.gov/publications/p969',
  reviewedOn: REVIEWED,
  note: 'Rule unchanged for 2026. Pub. 969 2025 edition checked.',
});
