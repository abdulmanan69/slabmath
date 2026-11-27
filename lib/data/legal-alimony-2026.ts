/**
 * Alimony (maintenance) rules in effect in 2026 for the states whose statute
 * sets a formula or a hard cap: Illinois and Colorado (formula), Texas,
 * Massachusetts and Florida (statutory caps on amount and length). Every other
 * state leaves amount and length to the court's weighing of factors, so the
 * calculator shows no number there (statute links live in legal-state-links-2026.ts).
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

/**
 * 750 ILCS 5/504(b-1)(1), as amended through P.A. 103-967 (eff. 1-1-25).
 * Guidelines apply when combined gross annual income is under $500,000 and the
 * payor owes no child support or maintenance from a prior relationship.
 * Amount: 33 1/3% of payor net minus 25% of payee net, but payee net plus
 * maintenance can't exceed 40% of combined net. Duration: length of marriage
 * times a factor from .20 (under 5 years) rising .04 per year to .80 (19-20
 * years); 20+ years, a term equal to the marriage or indefinite.
 */
export const IL_GUIDELINES = sourced({
  value: {
    combinedGrossBelow: 500_000,
    payorShare: 1 / 3,
    payeeShare: 0.25,
    combinedNetCap: 0.4,
    /** Index = completed years of marriage (0-19). */
    durationFactors: [
      0.2, 0.2, 0.2, 0.2, 0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.64, 0.68, 0.72, 0.76, 0.8,
    ],
  },
  year: 2026,
  source: '750 ILCS 5/504(b-1), Illinois Marriage and Dissolution of Marriage Act (P.A. 103-967)',
  sourceUrl: 'https://www.ilga.gov/Documents/legislation/ilcs/documents/075000050K504.htm',
  reviewedOn: REVIEWED,
});

/**
 * C.R.S. 14-10-114(3)(b) and (3.5): advisory guideline when the marriage is at
 * least 3 years and combined annual adjusted gross income is $240,000 or less.
 * Amount: 40% of combined monthly income minus the lower earner's monthly income
 * (never below zero). Not tax-deductible (every order after 2018): 80% of that
 * when combined monthly income is $10,000 or less, 75% from $10,000.01 to $20,000.
 * Term for 36-240 months of marriage from the statutory table; over 20 years the
 * court may set a term or go indefinite, not shorter than the 20-year term
 * without findings.
 */
export const CO_GUIDELINES = sourced({
  value: {
    minMonths: 36,
    maxTableMonths: 240,
    combinedAnnualMax: 240_000,
    combinedShare: 0.4,
    nonDeductibleLowFactor: 0.8,
    nonDeductibleHighFactor: 0.75,
    lowFactorMaxMonthly: 10_000,
  },
  year: 2026,
  source: 'C.R.S. 14-10-114(3)(b), (3.5), Colorado Revised Statutes (official OLLS printout)',
  sourceUrl: 'https://leg.colorado.gov/sites/default/files/images/olls/crs2024-title-14.pdf',
  reviewedOn: REVIEWED,
});

/** IRS Topic 452: alimony under instruments executed after 2018 is not deductible by the payer or taxable to the recipient. */
export const ALIMONY_TAX_RULE = sourced({
  value: { firstNonDeductibleYear: 2019 },
  year: 2026,
  source: 'IRS Tax Topic 452, Alimony and separate maintenance',
  sourceUrl: 'https://www.irs.gov/taxtopics/tc452',
  reviewedOn: REVIEWED,
});

/**
 * Colorado maintenance duration table, months of marriage 36 through 240 to
 * advisory months of maintenance, from Colorado Judicial Branch form FCF 425
 * (revised 10/14/2025). Index 0 = 36 months of marriage.
 */
export const CO_TERM_TABLE = sourced({
  value: [
    11, 12, 12, 12, 13, 13, 13, 14, 14, 15, 15, 15, 16, 16, 17, 17, 18, 18, 18, 19, 19, 20, 20, 21, 21, 21, 22, 22, 23, 23,
    24, 24, 25, 25, 26, 26, 27, 27, 28, 28, 29, 29, 30, 30, 31, 31, 32, 32, 33, 33, 34, 34, 35, 35, 36, 37, 37, 38, 38, 39,
    39, 40, 41, 41, 42, 42, 43, 43, 44, 45, 45, 46, 46, 47, 48, 48, 49, 50, 50, 51, 51, 52, 53, 53, 54, 55, 55, 56, 57, 57,
    58, 59, 59, 60, 61, 61, 62, 63, 63, 64, 65, 66, 66, 67, 68, 68, 69, 70, 71, 71, 72, 73, 74, 74, 75, 76, 76, 77, 77, 78,
    78, 79, 79, 80, 80, 81, 81, 82, 82, 83, 83, 84, 84, 85, 85, 86, 86, 87, 87, 88, 88, 89, 89, 90, 90, 91, 91, 92, 92, 93,
    93, 94, 94, 95, 95, 96, 96, 97, 97, 98, 98, 99, 99, 100, 100, 101, 101, 102, 102, 103, 103, 104, 104, 105, 105, 106,
    106, 107, 107, 108, 108, 109, 109, 110, 110, 111, 111, 112, 112, 113, 113, 114, 114, 115, 115, 116, 116, 117, 117, 118,
    118, 119, 119, 120, 120,
  ],
  year: 2026,
  source: 'Colorado Judicial Branch, FCF 425 Spousal/Partner Advisory Maintenance Guidelines Information (rev. 10/14/2025), Maintenance Duration Table',
  sourceUrl:
    'https://www.coloradojudicial.gov/sites/default/files/2026-01/FCF%20425%20Spousal_Partner%20Advisory%20Maintenance%20Guidelines%20Information.pdf',
  reviewedOn: REVIEWED,
});

/**
 * Tex. Fam. Code 8.051, 8.054, 8.055. Cap: the lesser of $5,000 a month or 20%
 * of the paying spouse's average monthly gross income. Length cap: 5 years
 * (under 10 years married and eligible through family violence, or 10-20
 * years), 7 years (20-30 years), 10 years (30+ years). Disability-based
 * maintenance can last as long as the disability does.
 */
export const TX_MAINTENANCE = sourced({
  value: { maxMonthly: 5_000, maxShareOfGross: 0.2, yearsLimits: { under20: 5, under30: 7, atLeast30: 10 } },
  year: 2026,
  source: 'Tex. Fam. Code 8.051, 8.054, 8.055 (Texas Legislative Council statutes)',
  sourceUrl: 'https://tcss.legis.texas.gov/resources/FA/htm/FA.8.htm',
  reviewedOn: REVIEWED,
});

/**
 * M.G.L. c. 208, 53(b) and 49(b)-(c). General term alimony should generally
 * not exceed the recipient's need or 30-35% of the difference in gross incomes.
 * Length: 50% of the months of marriage (5 years or less), 60% (5-10), 70%
 * (10-15), 80% (15-20); over 20 years the court may order indefinite alimony.
 */
export const MA_ALIMONY = sourced({
  value: { shareLow: 0.3, shareHigh: 0.35, durationBands: [{ upToMonths: 60, pct: 0.5 }, { upToMonths: 120, pct: 0.6 }, { upToMonths: 180, pct: 0.7 }, { upToMonths: 240, pct: 0.8 }] },
  year: 2026,
  source: 'Mass. Gen. Laws ch. 208, sections 49 and 53 (Alimony Reform Act)',
  sourceUrl: 'https://malegislature.gov/Laws/GeneralLaws/PartII/TitleIII/Chapter208/Section53',
  reviewedOn: REVIEWED,
});

/** M.G.L. c. 208, 49: durational limits for general term alimony. */
export const MA_DURATION = sourced({
  value: 'General term alimony limits: 50% / 60% / 70% / 80% of months married for marriages up to 5 / 10 / 15 / 20 years; indefinite allowed past 20.',
  year: 2026,
  source: 'Mass. Gen. Laws ch. 208, section 49(b)-(c)',
  sourceUrl: 'https://malegislature.gov/Laws/GeneralLaws/PartII/TitleIII/Chapter208/Section49',
  reviewedOn: REVIEWED,
});

/**
 * Fla. Stat. 61.08 (2026 Florida Statutes; last amended ch. 2023-315).
 * Durational alimony: none after a marriage under 3 years; amount is the lesser
 * of reasonable need or 35% of the difference in net incomes; length no more
 * than 50% of a short (under 10 years), 60% of a moderate (10 to 20) or 75% of a
 * long (20+) marriage. Bridge-the-gap max 2 years, rehabilitative max 5 years.
 */
export const FL_ALIMONY = sourced({
  value: { minYears: 3, netShare: 0.35, shortPct: 0.5, moderatePct: 0.6, longPct: 0.75, moderateFromYears: 10, longFromYears: 20 },
  year: 2026,
  source: 'Fla. Stat. 61.08 (2026), alimony',
  sourceUrl:
    'https://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0000-0099/0061/Sections/0061.08.html',
  reviewedOn: REVIEWED,
});
