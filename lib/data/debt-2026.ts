/**
 * Debt figures for 2026: the federal student loan repayment rules in effect for
 * 2026 (Pub. L. 119-21 created the Repayment Assistance Plan and the Tiered
 * Standard plan for loans made on or after July 1, 2026), the HHS 2026 poverty
 * guidelines that IBR uses, the 2026-27 Direct Loan rate inputs, and the Federal
 * Reserve's 2026 Q3 average credit card APR used as an editable default.
 * Every value checked against the primary source on reviewedOn.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

/** 20 U.S.C. 1087e as amended by Pub. L. 119-21 (RAP is subsection (q), Tiered Standard is (d)(7)). */
const USC_1087E = 'https://www.law.cornell.edu/uscode/text/20/1087e';
/** 20 U.S.C. 1098e, income-based repayment. */
const USC_1098E = 'https://www.law.cornell.edu/uscode/text/20/1098e';

/**
 * HHS poverty guidelines published January 15, 2026. Annual dollars:
 * base = 1-person household, perPerson = add for each extra person.
 * 48 states: 1 = $15,960, 4 = $33,000, 8 = $55,720.
 */
export const POVERTY_GUIDELINES = sourced({
  value: {
    contiguous: { base: 15960, perPerson: 5680 },
    alaska: { base: 19950, perPerson: 7100 },
    hawaii: { base: 18360, perPerson: 6530 },
  },
  year: 2026,
  source: 'U.S. Department of Health and Human Services, ASPE, 2026 Poverty Guidelines (91 FR, Jan. 15, 2026)',
  sourceUrl: 'https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines',
  reviewedOn: REVIEWED,
});

/**
 * RAP applicable base payment, 20 U.S.C. 1087e(q)(4)(B)(iv): $120 a year at AGI
 * up to $10,000, then 1% of AGI for $10,001-$20,000, rising 1 point per $10,000
 * step to 10% of AGI above $100,000. Each bracket: AGI up to `upTo` pays `pct`.
 */
export const RAP_BASE_PAYMENT = sourced({
  value: {
    floorAgi: 10000,
    floorAnnual: 120,
    brackets: [
      { upTo: 20000, pct: 1 },
      { upTo: 30000, pct: 2 },
      { upTo: 40000, pct: 3 },
      { upTo: 50000, pct: 4 },
      { upTo: 60000, pct: 5 },
      { upTo: 70000, pct: 6 },
      { upTo: 80000, pct: 7 },
      { upTo: 90000, pct: 8 },
      { upTo: 100000, pct: 9 },
      { upTo: Infinity, pct: 10 },
    ],
  },
  year: 2026,
  source: '20 U.S.C. 1087e(q)(4)(B)(iv), Repayment Assistance Plan applicable base payment (Pub. L. 119-21), available July 1, 2026',
  sourceUrl: USC_1087E,
  reviewedOn: REVIEWED,
});

/** RAP rules: monthly = base/12 - $50 per dependent, $10 minimum, interest waiver, up to $50 principal match, 360 payments. */
export const RAP_RULES = sourced({
  value: {
    dependentReductionMonthly: 50,
    minimumMonthly: 10,
    principalMatchMonthly: 50,
    paymentsToCancel: 360,
    startDate: '2026-07-01',
  },
  year: 2026,
  source: '20 U.S.C. 1087e(q)(1)(D), (q)(2)(A)-(B) and (q)(4)(B)(i)-(ii) (Pub. L. 119-21)',
  sourceUrl: USC_1087E,
  reviewedOn: REVIEWED,
});

/** Tiered Standard plan for loans made on or after July 1, 2026, 20 U.S.C. 1087e(d)(7)(A)(i). Term by total principal. */
export const TIERED_STANDARD = sourced({
  value: [
    { under: 25000, years: 10 },
    { under: 50000, years: 15 },
    { under: 100000, years: 20 },
    { under: Infinity, years: 25 },
  ],
  year: 2026,
  source: '20 U.S.C. 1087e(d)(7)(A)(i), Tiered Standard repayment plan (Pub. L. 119-21)',
  sourceUrl: USC_1087E,
  reviewedOn: REVIEWED,
});

/**
 * Income-based repayment, 20 U.S.C. 1098e: 15% of AGI over 150% of the poverty
 * line, or 10% for new borrowers on or after July 1, 2014 (and before July 1, 2026),
 * capped at the 10-year standard payment. Forgiveness after 25 years, or 20 for new borrowers.
 */
export const IBR_RULES = sourced({
  value: {
    povertyMultiple: 1.5,
    pctOld: 15,
    pctNew: 10,
    yearsOld: 25,
    yearsNew: 20,
    newBorrowerFrom: '2014-07-01',
    loansBefore: '2026-07-01',
  },
  year: 2026,
  source: '20 U.S.C. 1098e(a)(3), (b)(6)-(7) and (e), as amended by Pub. L. 119-21',
  sourceUrl: USC_1098E,
  reviewedOn: REVIEWED,
});

/** Standard plan: fixed payment over not more than 10 years, 20 U.S.C. 1078(b)(9)(A)(i) via 1087e(d)(1)(A). */
export const STANDARD_YEARS = sourced({
  value: 10,
  year: 2026,
  source: '20 U.S.C. 1078(b)(9)(A)(i) and 1087e(d)(1)(A), standard repayment plan for loans made before July 1, 2026',
  sourceUrl: 'https://www.law.cornell.edu/uscode/text/20/1078',
  reviewedOn: REVIEWED,
});

/**
 * Direct Loan fixed rate for loans first disbursed July 1, 2026 - June 30, 2027:
 * high yield of the May 12, 2026 10-year Treasury note auction (4.468%) plus the
 * statutory add-on in 20 U.S.C. 1087e(b)(8). Undergraduate 4.468 + 2.05 = 6.518%.
 */
export const TREASURY_10YR_MAY_2026 = sourced({
  value: { highYieldPct: 4.468, auctionDate: '2026-05-12', cusip: '91282CQQ7' },
  year: 2026,
  source: 'U.S. Treasury, TreasuryDirect auction results, 10-year note auctioned May 12, 2026 (CUSIP 91282CQQ7)',
  sourceUrl: 'https://www.treasurydirect.gov/TA_WS/securities/search?securityType=Note&securityTerm=10-Year&startDate=2026-05-01&endDate=2026-05-31&format=json',
  reviewedOn: REVIEWED,
});

export const DIRECT_LOAN_ADD_ON = sourced({
  value: {
    undergrad: { addOnPct: 2.05, capPct: 8.25 },
    gradUnsub: { addOnPct: 3.6, capPct: 9.5 },
    plus: { addOnPct: 4.6, capPct: 10.5 },
  },
  year: 2026,
  source: '20 U.S.C. 1087e(b)(8), Direct Loan interest rates for loans first disbursed on or after July 1, 2013',
  sourceUrl: USC_1087E,
  reviewedOn: REVIEWED,
});

/** Federal Reserve G.19, commercial bank interest rate on credit card plans, 2026 Q3 (preliminary), released Nov 6, 2026. */
export const CARD_APR_2026Q3 = sourced({
  value: { accountsAssessedInterestPct: 22.36, allAccountsPct: 21.19, quarter: '2026 Q3' },
  year: 2026,
  source: 'Federal Reserve Statistical Release G.19, Consumer Credit, Nov. 6, 2026: interest rate on credit card plans, 2026 Q3',
  sourceUrl: 'https://www.federalreserve.gov/releases/g19/current/default.htm',
  reviewedOn: REVIEWED,
});
