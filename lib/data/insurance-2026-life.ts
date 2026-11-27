/**
 * Figures the life and liability tools cite for 2026: Social Security survivor
 * benefits, the group-term life exclusion, the estate tax exclusion, the federal
 * wage garnishment cap and state regulator guidance on umbrella policies.
 * Every value checked against the primary source on reviewedOn.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

export const SSA_SURVIVOR_2026 = sourced({
  value: {
    lumpSumDeathPayment: 255,
    /** Surviving spouse: starts at 71.5% at the earliest age, 100% at full retirement age. */
    spouseMinPct: 71.5,
    spouseFullPct: 100,
    childPct: 75,
  },
  year: 2026,
  source: 'Social Security Administration, What you could get from Survivor benefits',
  sourceUrl: 'https://www.ssa.gov/survivor/amount',
  reviewedOn: REVIEWED,
});

/** Employer-paid group-term life above this amount is taxable (imputed income). */
export const GROUP_TERM_LIFE_EXCLUSION_2026 = sourced({
  value: 50000,
  year: 2026,
  source: 'IRS Pub. 15-B (2026), Group-Term Life Insurance Coverage',
  sourceUrl: 'https://www.irs.gov/publications/p15b',
  reviewedOn: REVIEWED,
});

/** Federal estate tax basic exclusion amount for deaths in 2026. */
export const ESTATE_EXCLUSION_2026 = sourced({
  value: 15000000,
  year: 2026,
  source: 'IRS Rev. Proc. 2025-32, section 3.14 (OBBBA section 70106)',
  sourceUrl: 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf',
  reviewedOn: REVIEWED,
});

/** Life insurance paid to a beneficiary because of the insured's death is generally not taxable income (interest is). */
export const LIFE_PROCEEDS_TAX_FREE_2026 = sourced({
  value: true,
  year: 2026,
  source: 'IRS FAQ, Life insurance and disability insurance proceeds',
  sourceUrl: 'https://www.irs.gov/faqs/interest-dividends-other-types-of-income/life-insurance-disability-insurance-proceeds',
  reviewedOn: REVIEWED,
});

/** Ordinary wage garnishment cap: the lesser of 25% of disposable earnings or the excess over 30x the federal minimum wage. */
export const GARNISHMENT_CAP_2026 = sourced({
  value: { pctOfDisposable: 25, stateLowerLawWins: true },
  year: 2026,
  source: 'U.S. Department of Labor, Fact Sheet #30, Consumer Credit Protection Act Title III',
  sourceUrl: 'https://www.dol.gov/agencies/whd/fact-sheets/30-cppa',
  reviewedOn: REVIEWED,
});

/** State regulator guidance on personal umbrella policies. */
export const UMBRELLA_GUIDANCE_2026 = sourced({
  value: {
    /** Most personal umbrella policies are sold in million-dollar increments. */
    incrementUsd: 1000000,
    /** Basic home policies usually limit personal liability to this much per claim. */
    typicalHomeLiabilityPerClaim: 100000,
    /** If you drop required underlying coverage, the umbrella treats the missing limit as a deductible. */
    missingUnderlyingIsDeductible: true,
  },
  year: 2026,
  source: 'Massachusetts Division of Insurance, Personal Umbrella and Excess Liability Insurance',
  sourceUrl: 'https://www.mass.gov/info-details/personal-umbrella-and-excess-liability-insurance',
  reviewedOn: REVIEWED,
});
