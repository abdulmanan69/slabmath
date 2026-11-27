/**
 * Payroll and income tax rates for 2026 used to value pre-tax HSA and FSA money,
 * and the 2026 ACA out-of-pocket ceiling used to sanity-check plan inputs.
 * Every value checked against the primary source on reviewedOn.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

/** Federal income tax bracket rates for 2026 (the same rates for every filing status). */
export const FEDERAL_RATES_2026 = sourced({
  value: [10, 12, 22, 24, 32, 35, 37],
  year: 2026,
  source: 'IRS Rev. Proc. 2025-32, section 4.01 (tax rate tables)',
  sourceUrl: 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf',
  reviewedOn: REVIEWED,
});

/** Employee FICA rates and the 2026 Social Security wage base. */
export const FICA_2026 = sourced({
  value: { socialSecurityPct: 6.2, medicarePct: 1.45, wageBase: 184500 },
  year: 2026,
  source: 'IRS Tax Topic 751, Social Security and Medicare withholding rates',
  sourceUrl: 'https://www.irs.gov/taxtopics/tc751',
  reviewedOn: REVIEWED,
});

/** HSA money through a cafeteria plan and health FSA money skip income tax withholding, Social Security, Medicare and FUTA. */
export const PRETAX_PAYROLL_2026 = sourced({
  value: { hsaViaPayrollSkipsFica: true, healthFsaSkipsFica: true },
  year: 2026,
  source: 'IRS Pub. 15-B (2026), Health Savings Accounts and Table 2-1 (accident and health benefits)',
  sourceUrl: 'https://www.irs.gov/publications/p15b',
  reviewedOn: REVIEWED,
});

/** ACA maximum annual limitation on cost sharing for non-grandfathered plans, 2026. */
export const ACA_MAX_OOP_2026 = sourced({
  value: { self: 10600, family: 21200 },
  year: 2026,
  source: 'CMS, Premium Adjustment Percentage guidance for 2027 (states the 2026 parameters)',
  sourceUrl: 'https://www.cms.gov/files/document/2027-papi-parameters-guidance-2026-01-29.pdf',
  reviewedOn: REVIEWED,
});
