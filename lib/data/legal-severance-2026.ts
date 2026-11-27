/**
 * Severance figures for 2026: federal withholding on supplemental wages,
 * FICA rates and the Social Security wage base (IRS Publication 15, 2026),
 * the DOL position that no federal law requires severance pay, and the WARN
 * Act notice and liability rules. Every value checked against the primary
 * source on reviewedOn.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';
const PUB_15 = 'https://www.irs.gov/publications/p15';

/**
 * Pub. 15 (2026), section 7: severance pay and payments for accumulated sick
 * leave are supplemental wages. Optional flat rate 22% (only if income tax was
 * withheld from regular wages this year or last). Mandatory 37% on supplemental
 * wages over $1 million in the calendar year, without regard to Form W-4.
 * A lump-sum payout of unused vacation is treated as a supplemental wage payment.
 */
export const SUPPLEMENTAL_WITHHOLDING = sourced({
  value: { flatRate: 0.22, overMillionRate: 0.37, millionThreshold: 1_000_000 },
  year: 2026,
  source: 'IRS Publication 15 (2026), Employer’s Tax Guide, section 7, Supplemental Wages',
  sourceUrl: PUB_15,
  reviewedOn: REVIEWED,
});

/**
 * Pub. 15 (2026): Social Security 6.2% employee share up to the $184,500 wage
 * base; Medicare 1.45% with no wage base; Additional Medicare Tax 0.9% withheld
 * on wages over $200,000 paid by one employer in the calendar year.
 * "Severance payments are wages subject to social security and Medicare taxes."
 */
export const FICA_2026 = sourced({
  value: {
    socialSecurityRate: 0.062,
    socialSecurityWageBase: 184_500,
    medicareRate: 0.0145,
    additionalMedicareRate: 0.009,
    additionalMedicareThreshold: 200_000,
  },
  year: 2026,
  source: 'IRS Publication 15 (2026), Employer’s Tax Guide: Social Security and Medicare tax rates and wage base',
  sourceUrl: PUB_15,
  reviewedOn: REVIEWED,
});

/** DOL: "There is no requirement in the Fair Labor Standards Act (FLSA) for severance pay." It is a matter of agreement. */
export const NO_FEDERAL_SEVERANCE_LAW = sourced({
  value: 'The FLSA does not require severance pay. It is a matter of agreement between employer and employee.',
  year: 2026,
  source: 'U.S. Department of Labor, Severance Pay',
  sourceUrl: 'https://www.dol.gov/general/topic/wages/severancepay',
  reviewedOn: REVIEWED,
});

/**
 * WARN Act. Covered employers have 100 or more employees (not counting most
 * workers with under 6 months in the last 12, or averaging under 20 hours a
 * week) and must give at least 60 calendar days' written notice of a plant
 * closing or mass layoff affecting 50 or more employees at a single site.
 */
export const WARN_NOTICE = sourced({
  value: { noticeDays: 60, employerMinEmployees: 100, siteMinEmployees: 50 },
  year: 2026,
  source: 'U.S. Department of Labor, Plant Closings and Layoffs (WARN Act)',
  sourceUrl: 'https://www.dol.gov/general/topic/termination/plantclosings',
  reviewedOn: REVIEWED,
});

/**
 * 29 U.S.C. 2104(a)(1): back pay and benefits for each day of violation, up to
 * a maximum of 60 days, and never more than half the days the employee worked there.
 */
export const WARN_LIABILITY = sourced({
  value: { maxDays: 60 },
  year: 2026,
  source: '29 U.S.C. 2104(a)(1), WARN Act employer liability',
  sourceUrl: 'https://www.law.cornell.edu/uscode/text/29/2104',
  reviewedOn: REVIEWED,
});
