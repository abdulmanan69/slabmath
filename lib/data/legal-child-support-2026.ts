/**
 * Child support guideline figures in effect in 2026 for the five states the
 * calculator implements: Texas, New York, Nevada, Mississippi and Wisconsin.
 * Each one is a percentage-of-income guideline taken from the state's own
 * statute, regulation or guideline agency. Other states get no number; see
 * legal-state-links-2026.ts for their official calculators.
 * Percentage arrays are indexed by number of children minus 1; the last entry
 * covers that many children or more.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

/**
 * Tex. Fam. Code 154.125(b) and (c), 154.126, 154.128, as quoted in the Texas
 * OAG Child Support Guidelines Review Report (December 2025).
 * Standard: 20/25/30/35/40% of net resources; 6+ children "not less than the
 * amount for 5". Low-income (monthly net resources under $1,000): 15/20/25/30/35%.
 * The percentages apply to net resources up to the cap the Title IV-D agency
 * publishes: $11,700 a month, effective September 1, 2025 (adjusted every six years).
 * 154.128: children in more than one household get a credit computed from the
 * one-household schedule; the 154.129 table gives the same result.
 */
export const TX_GUIDELINES = sourced({
  value: {
    standard: [0.2, 0.25, 0.3, 0.35, 0.4],
    lowIncome: [0.15, 0.2, 0.25, 0.3, 0.35],
    capMonthly: 11_700,
    lowIncomeBelowMonthly: 1_000,
  },
  year: 2026,
  source: 'Texas OAG, Texas Child Support Guidelines Review Report (Dec. 2025), quoting Tex. Fam. Code 154.125, 154.128, 154.129; cap $11,700 eff. Sept. 1, 2025',
  sourceUrl:
    'https://www.texasattorneygeneral.gov/sites/default/files/images/executive-management/2026/CSD_Final%20Report_2025_High_Res.pdf',
  reviewedOn: REVIEWED,
});

/** OAG 2026 tax charts: low-income obligors are those with monthly net resources under $1,000; net income method. */
export const TX_TAX_CHARTS = sourced({
  value: 'Net monthly income = gross minus Social Security, Medicare and federal income tax for a single filer with the standard deduction.',
  year: 2026,
  source: 'Texas OAG, 2026 Tax Charts (Tex. Fam. Code 154.061(b))',
  sourceUrl: 'https://csapps.oag.texas.gov/system/files/2026-01/final_2026_taxcharts.pdf',
  reviewedOn: REVIEWED,
});

/**
 * N.Y. Family Court Act 413(1)(b)-(d) (same text in DRL 240(1-b)): 17/25/29/31%
 * and no less than 35% for 5+, applied to combined parental income up to the
 * cap and prorated by each parent's share. Income is after FICA, NYC/Yonkers tax
 * and support or maintenance actually paid. Low-income rule: if the obligation
 * would leave the noncustodial parent below the poverty guideline, $25 a month;
 * below the self-support reserve, the greater of $50 a month or income minus the reserve.
 */
export const NY_CSSA = sourced({
  value: { pct: [0.17, 0.25, 0.29, 0.31, 0.35] },
  year: 2026,
  source: 'N.Y. Family Court Act 413 (Child Support Standards Act)',
  sourceUrl: 'https://www.nysenate.gov/legislation/laws/FCT/413',
  reviewedOn: REVIEWED,
});

/** OTDA Child Support Standards Chart LDSS-4515, released 03/01/2026. */
export const NY_CSSA_AMOUNTS = sourced({
  value: {
    combinedIncomeCap: 193_000,
    selfSupportReserve: 21_546,
    povertyGuideline: 15_960,
    minAnnualBelowPoverty: 300,
    minAnnualBelowReserve: 600,
  },
  year: 2026,
  source: 'NYS OTDA, Child Support Standards Chart, LDSS-4515 (released 03/01/2026)',
  sourceUrl: 'https://pseudo-childsupport.otda.ny.gov/pdfs/CSSA.pdf',
  reviewedOn: REVIEWED,
});

/**
 * NAC 425.140 (eff. Feb. 1, 2020): tiered percentages of the obligor's monthly
 * gross income. First $6,000 / $6,000.01-$10,000 / over $10,000.
 * Each child past four adds 2% / 1% / 0.5%.
 */
export const NV_SCHEDULE = sourced({
  value: {
    breaks: [6_000, 10_000],
    rates: [
      [0.16, 0.08, 0.04],
      [0.22, 0.11, 0.06],
      [0.26, 0.13, 0.06],
      [0.28, 0.14, 0.07],
    ],
    perExtraChild: [0.02, 0.01, 0.005],
  },
  year: 2026,
  source: 'Nev. Admin. Code 425.140, schedule for base child support obligation',
  sourceUrl: 'https://www.law.cornell.edu/regulations/nevada/NAC-425-140',
  reviewedOn: REVIEWED,
});

/** NAC 425.115(3): joint physical custody, each party's obligation is figured and offset; the higher one pays the difference. */
export const NV_JOINT_CUSTODY = sourced({
  value: 'Joint physical custody: compute each party’s obligation, offset, higher obligation pays the difference.',
  year: 2026,
  source: 'Nev. Admin. Code 425.115(3)',
  sourceUrl: 'https://www.law.cornell.edu/regulations/nevada/NAC-425-115',
  reviewedOn: REVIEWED,
});

/**
 * Miss. Code 43-19-101 as amended by HB 1067 (2022): 14/20/22/24/26% (5+) of
 * monthly adjusted gross income (gross minus taxes, Social Security and
 * mandatory retirement, minus court-ordered support for other children).
 * Written finding required when adjusted gross income is over $100,000 or
 * under $10,000 a year. Unchanged by later sessions through 2026.
 */
export const MS_GUIDELINES = sourced({
  value: { pct: [0.14, 0.2, 0.22, 0.24, 0.26], findingAboveAnnual: 100_000, findingBelowAnnual: 10_000 },
  year: 2026,
  source: 'Miss. Code Ann. 43-19-101, text as amended by HB 1067 (2022 Reg. Sess.)',
  sourceUrl: 'https://billstatus.ls.state.ms.us/documents/2022/pdf/HB/1000-1099/HB1067SG.pdf',
  reviewedOn: REVIEWED,
});

/**
 * HB 1662 (2026), Laws ch. 467, eff. July 1, 2026, amending Miss. Code 93-5-24:
 * joint custody with equally shared parenting time, compute a 43-19-101 award
 * for each parent as if each were the obligor; the parent with the higher
 * adjusted gross income pays the difference.
 */
export const MS_EQUAL_TIME = sourced({
  value: 'Equal parenting time: each parent figured as obligor; higher adjusted gross income pays the difference.',
  year: 2026,
  source: 'Mississippi HB 1662 (2026 Reg. Sess.), ch. 467, eff. July 1, 2026, amending Miss. Code 93-5-24',
  sourceUrl: 'https://billstatus.ls.state.ms.us/documents/2026/pdf/HB/1600-1699/HB1662SG.pdf',
  reviewedOn: REVIEWED,
});

/**
 * Wisconsin DCF, DCF 150 guidance: 17/25/29/31/34% (5+) of the payer's income
 * for child support (gross). High-income payer: the standard on the first
 * $7,000 a month, then 14/20/23/25/27% from $7,000 to $12,500, then
 * 10/15/17/19/20% above $12,500. Shared placement applies when both parents
 * have at least 25% (92 days) of placement: income x percentage x 150% x the
 * other parent's share of time, offset. Low-income payer guidelines cover
 * income between 75% and 150% of the federal poverty level.
 */
export const WI_GUIDELINES = sourced({
  value: {
    pct: [0.17, 0.25, 0.29, 0.31, 0.34],
    highFirstMonthly: 7_000,
    highSecondMonthly: 12_500,
    highMid: [0.14, 0.2, 0.23, 0.25, 0.27],
    highTop: [0.1, 0.15, 0.17, 0.19, 0.2],
    sharedMinNights: 92,
    sharedMultiplier: 1.5,
    lowIncomeFplMultiple: 1.5,
  },
  year: 2026,
  source: 'Wisconsin DCF, Tools to Estimate Income and Support Amounts (DCF 150 percentage, high-income, shared-placement and low-income rules)',
  sourceUrl: 'https://dcf.wisconsin.gov/cs/order/tools',
  reviewedOn: REVIEWED,
});

/** HHS 2026 poverty guideline, one person, 48 contiguous states and DC. Wisconsin's low-income cutoff is 150% of this. */
export const FPL_ONE_PERSON = sourced({
  value: 15_960,
  year: 2026,
  source: 'U.S. HHS ASPE, 2026 Poverty Guidelines',
  sourceUrl: 'https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines',
  reviewedOn: REVIEWED,
});
