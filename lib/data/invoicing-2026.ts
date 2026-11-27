/**
 * Invoicing rule figures for 2026. One module = one rule year.
 * Cited in the invoicing tools' notes and copy. No state late-fee or usury
 * caps live here on purpose: they vary by state and contract type, so the
 * tools tell users to check their own state's rule instead.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

/** Interest federal agencies owe on late vendor payments, July 1 to December 31, 2026. Percent per year. */
export const PROMPT_PAYMENT_RATE_H2 = sourced({
  value: 4.75,
  year: 2026,
  source: 'Bureau of the Fiscal Service, Prompt Payment interest rate for July 1 to December 31, 2026',
  sourceUrl: 'https://fiscal.treasury.gov/prompt-payment/rates.html',
  reviewedOn: REVIEWED,
  note: 'Set every six months. Applies to federal agencies paying vendors late, not to private invoices.',
});

/**
 * Prompt Payment Act: with no due date in the contract, payment is due 30 days after a proper
 * invoice is received, and a due date on a weekend or federal holiday may be paid the next
 * business day with no interest penalty.
 */
export const PROMPT_PAYMENT_DEFAULT_DAYS = sourced({
  value: 30,
  year: 2026,
  source: 'Treasury Financial Manual, Vol. 1, Part 4A, Chapter 5000 (Prompt Payment Act guidance), sections 5040.60 and 5040.100',
  sourceUrl: 'https://tfx.treasury.gov/tfm/volume1/part4a/chapter-5000-prompt-payment-act-ppa-guidance-heads-government-departments',
  reviewedOn: REVIEWED,
});

/** Form 1099-NEC reporting threshold for payments made in 2026 (up from $600). Dollars per payee per year. */
export const NEC_1099_THRESHOLD = sourced({
  value: 2000,
  year: 2026,
  source: 'IRS, Am I required to file a Form 1099 or other information return?',
  sourceUrl: 'https://www.irs.gov/businesses/small-businesses-self-employed/am-i-required-to-file-a-form-1099-or-other-information-return',
  reviewedOn: REVIEWED,
  note: 'P.L. 119-21 raised it from $600 for payments made after 2025. Inflation-adjusted after 2026.',
});

/** General IRS record-keeping period, in years, when no longer period applies. */
export const IRS_RECORDS_YEARS = sourced({
  value: 3,
  year: 2026,
  source: 'IRS, How long should I keep records?',
  sourceUrl: 'https://www.irs.gov/businesses/small-businesses-self-employed/how-long-should-i-keep-records',
  reviewedOn: REVIEWED,
});

/**
 * New York State Freelance Isn't Free Act (General Business Law Article 44-A, in effect since
 * August 28, 2024): covers services of $800 or more, requires a written contract, and payment is
 * due by the contract date or within 30 days after the work is done.
 */
export const NY_FREELANCE = sourced({
  value: { thresholdUsd: 800, defaultPayDays: 30, inEffectSince: '2024-08-28' },
  year: 2026,
  source: 'New York State Attorney General, Wages and pay (freelance workers); NYS Department of Labor, Freelance Isn’t Free Act',
  sourceUrl: 'https://ag.ny.gov/resources/individuals/workers-rights/wages-pay',
  reviewedOn: REVIEWED,
  note: 'Effective date and Article 44-A confirmed at https://dol.ny.gov/freelance-isnt-free-act',
});

/**
 * Illinois Freelance Worker Protection Act (in effect since July 1, 2024): covers work of $500 or
 * more over 120 days, written contract on request, payment by the contract date or within 30 days
 * of completing the work.
 */
export const IL_FREELANCE = sourced({
  value: { thresholdUsd: 500, windowDays: 120, defaultPayDays: 30, inEffectSince: '2024-07-01' },
  year: 2026,
  source: 'Illinois Department of Labor, Freelance Worker Protection Act FAQ',
  sourceUrl: 'https://labor.illinois.gov/faqs/freelance-worker-protection-act.html',
  reviewedOn: REVIEWED,
});
