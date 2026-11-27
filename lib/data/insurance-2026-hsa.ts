/**
 * HSA and HDHP figures for calendar year 2026, plus the 2025 law changes
 * (Pub. L. 119-21, the OBBBA) that took effect for 2026 HSA eligibility.
 * Every value checked against the primary source on reviewedOn.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';
const RP_2025_19 = 'https://www.irs.gov/pub/irs-drop/rp-25-19.pdf';
const USC_223 = 'https://uscode.house.gov/us/usc/119-121/t26/s223/';
const NOTICE_2026_5 = 'https://www.irs.gov/pub/irs-drop/n-26-05.pdf';

/** Annual HSA contribution limit (employer + employee money combined). */
export const HSA_LIMIT_2026 = sourced({
  value: { self: 4400, family: 8750 },
  year: 2026,
  source: 'IRS Rev. Proc. 2025-19, section 2.01(1)',
  sourceUrl: RP_2025_19,
  reviewedOn: REVIEWED,
});

/** Catch-up for an eligible person age 55 or older by Dec 31. Fixed by statute, not indexed. */
export const HSA_CATCH_UP_2026 = sourced({
  value: 1000,
  year: 2026,
  source: '26 U.S.C. 223(b)(3) ($1,000 for 2009 and later); repeated in IRS Pub. 15-B (2026)',
  sourceUrl: USC_223,
  reviewedOn: REVIEWED,
});

/** HDHP definition: minimum deductible and maximum out-of-pocket (deductible, copays, coinsurance; not premiums). */
export const HDHP_2026 = sourced({
  value: { minDeductibleSelf: 1700, minDeductibleFamily: 3400, maxOopSelf: 8500, maxOopFamily: 17000 },
  year: 2026,
  source: 'IRS Rev. Proc. 2025-19, section 2.01(2)',
  sourceUrl: RP_2025_19,
  reviewedOn: REVIEWED,
});

/** Penalty rates and the last-month rule's testing period, from the statute. */
export const HSA_RULES_2026 = sourced({
  value: {
    /** Additional tax on distributions not used for qualified medical expenses, before 65, disability or death. */
    nonQualifiedAdditionalTaxPct: 20,
    /** Additional tax on income added back when you fail the last-month rule testing period. */
    testingPeriodAdditionalTaxPct: 10,
    /** Testing period after using the last-month rule: through the last day of the 12th month after December. */
    testingPeriodMonths: 12,
    /** Excise tax on excess contributions left in the account (IRC 4973). */
    excessContributionExcisePct: 6,
  },
  year: 2026,
  source: '26 U.S.C. 223(b)(8) and 223(f)(4); 6% excise per IRC 4973 as explained in IRS Pub. 969',
  sourceUrl: USC_223,
  reviewedOn: REVIEWED,
  note: 'Rules unchanged for 2026. Pub. 969 (2025 edition, https://www.irs.gov/publications/p969) checked for the 6% excise and the April 15 deadline pattern.',
});

/** OBBBA changes in force for 2026 eligibility. */
export const OBBBA_HSA_2026 = sourced({
  value: {
    /** Bronze and catastrophic plans available as individual coverage through an Exchange count as HDHPs. */
    bronzeCatastrophicAreHdhp: true,
    /** Direct primary care: monthly fee caps that keep a DPC arrangement HSA-compatible. */
    dpcMonthlyFeeCapSelf: 150,
    dpcMonthlyFeeCapFamily: 300,
    /** Telehealth before the deductible no longer breaks HDHP status (permanent, plan years after 2024). */
    telehealthSafeHarborPermanent: true,
  },
  year: 2026,
  source: 'IRS Notice 2026-5 (OBBBA, Pub. L. 119-21, sections 71306-71308)',
  sourceUrl: NOTICE_2026_5,
  reviewedOn: REVIEWED,
});

/**
 * States that tax HSA contributions. Only states verified on the state tax agency's site are listed.
 * California: FTB Publication 1001 says California does not conform to federal HSA treatment.
 */
export const STATES_TAXING_HSA_2026 = sourced({
  value: ['California'],
  year: 2026,
  source: 'California Franchise Tax Board, Publication 1001, Health Savings Account section',
  sourceUrl: 'https://www.ftb.ca.gov/forms/2025/2025-1001-publication.pdf',
  reviewedOn: REVIEWED,
  note: 'Latest edition is for 2025 returns. No California HSA conformity law found for 2026 (AB 781 not enacted as of review). Other states not verified.',
});
