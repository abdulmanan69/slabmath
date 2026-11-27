/**
 * Federal tax figures for tax year 2026. One module = one year (2026).
 * Brackets, standard deduction, capital-gains breakpoints and QBI thresholds come from
 * IRS Rev. Proc. 2025-32 (the 2026 inflation adjustments, reflecting the One, Big,
 * Beautiful Bill Act). Payroll figures come from the SSA 2026 COLA fact sheet and IRS topics.
 */
import { sourced } from './sourced';

export type FilingStatus = 'single' | 'mfj' | 'hoh' | 'mfs';

/** `upTo` is the top of the bracket in taxable income. The last bracket uses Infinity. */
export interface Bracket {
  upTo: number;
  rate: number;
}

const REVIEWED = '2026-11-28';
const RP = 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf';

export const BRACKETS_2026 = sourced<Record<FilingStatus, Bracket[]>>({
  value: {
    single: [
      { upTo: 12_400, rate: 0.1 },
      { upTo: 50_400, rate: 0.12 },
      { upTo: 105_700, rate: 0.22 },
      { upTo: 201_775, rate: 0.24 },
      { upTo: 256_225, rate: 0.32 },
      { upTo: 640_600, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
    mfj: [
      { upTo: 24_800, rate: 0.1 },
      { upTo: 100_800, rate: 0.12 },
      { upTo: 211_400, rate: 0.22 },
      { upTo: 403_550, rate: 0.24 },
      { upTo: 512_450, rate: 0.32 },
      { upTo: 768_700, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
    hoh: [
      { upTo: 17_700, rate: 0.1 },
      { upTo: 67_450, rate: 0.12 },
      { upTo: 105_700, rate: 0.22 },
      { upTo: 201_750, rate: 0.24 },
      { upTo: 256_200, rate: 0.32 },
      { upTo: 640_600, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
    mfs: [
      { upTo: 12_400, rate: 0.1 },
      { upTo: 50_400, rate: 0.12 },
      { upTo: 105_700, rate: 0.22 },
      { upTo: 201_775, rate: 0.24 },
      { upTo: 256_225, rate: 0.32 },
      { upTo: 384_350, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
  },
  year: 2026,
  source: 'IRS Rev. Proc. 2025-32, sec. 4.01, tax rate tables for taxable years beginning in 2026',
  sourceUrl: RP,
  reviewedOn: REVIEWED,
});

export const STANDARD_DEDUCTION_2026 = sourced<Record<FilingStatus, number>>({
  value: { single: 16_100, mfj: 32_200, hoh: 24_150, mfs: 16_100 },
  year: 2026,
  source: 'IRS Rev. Proc. 2025-32, sec. 4.14, standard deduction',
  sourceUrl: RP,
  reviewedOn: REVIEWED,
});

/** Taxable-income breakpoints: 0% up to zeroMax, 15% up to fifteenMax, 20% above. */
export const CAPITAL_GAINS_2026 = sourced<Record<FilingStatus, { zeroMax: number; fifteenMax: number }>>({
  value: {
    single: { zeroMax: 49_450, fifteenMax: 545_500 },
    mfj: { zeroMax: 98_900, fifteenMax: 613_700 },
    hoh: { zeroMax: 66_200, fifteenMax: 579_600 },
    mfs: { zeroMax: 49_450, fifteenMax: 306_850 },
  },
  year: 2026,
  source: 'IRS Rev. Proc. 2025-32, sec. 4.03, maximum capital gains rate amounts',
  sourceUrl: RP,
  reviewedOn: REVIEWED,
});

/** Section 199A: 20% of QBI, capped at 20% of taxable income minus net capital gain. Limits start above the threshold. */
export const QBI_2026 = sourced({
  value: {
    rate: 0.2,
    threshold: { single: 201_750, mfj: 403_500, hoh: 201_750, mfs: 201_775 } as Record<FilingStatus, number>,
  },
  year: 2026,
  source: 'IRS Rev. Proc. 2025-32, sec. 4.26 (threshold); IRS, Qualified business income deduction (20% rate)',
  sourceUrl: RP,
  reviewedOn: REVIEWED,
  note: '20% rate and taxable-income cap: https://www.irs.gov/newsroom/qualified-business-income-deduction',
});

export const SOCIAL_SECURITY_2026 = sourced({
  value: { wageBase: 184_500, employeeRate: 0.062, employerRate: 0.062, selfEmployedRate: 0.124 },
  year: 2026,
  source: 'SSA, 2026 Cost-of-Living Adjustment (COLA) Fact Sheet: OASDI 6.2% up to $184,500',
  sourceUrl: 'https://www.ssa.gov/news/en/cola/factsheets/2026.html',
  reviewedOn: REVIEWED,
});

export const MEDICARE_2026 = sourced({
  value: { employeeRate: 0.0145, employerRate: 0.0145, selfEmployedRate: 0.029 },
  year: 2026,
  source: 'SSA, 2026 COLA Fact Sheet: HI 1.45% on all earnings, no limit',
  sourceUrl: 'https://www.ssa.gov/news/en/cola/factsheets/2026.html',
  reviewedOn: REVIEWED,
});

/** Employers withhold 0.9% on wages over $200,000 regardless of filing status; liability uses these thresholds. */
export const ADDITIONAL_MEDICARE_2026 = sourced({
  value: {
    rate: 0.009,
    withholdingThreshold: 200_000,
    threshold: { single: 200_000, mfj: 250_000, hoh: 200_000, mfs: 125_000 } as Record<FilingStatus, number>,
  },
  year: 2026,
  source: 'IRS Topic no. 560, Additional Medicare Tax',
  sourceUrl: 'https://www.irs.gov/taxtopics/tc560',
  reviewedOn: REVIEWED,
});

export const NIIT_2026 = sourced({
  value: {
    rate: 0.038,
    threshold: { single: 200_000, mfj: 250_000, hoh: 200_000, mfs: 125_000 } as Record<FilingStatus, number>,
  },
  year: 2026,
  source: 'IRS Topic no. 559, Net Investment Income Tax',
  sourceUrl: 'https://www.irs.gov/taxtopics/tc559',
  reviewedOn: REVIEWED,
});

export const SELF_EMPLOYMENT_2026 = sourced({
  value: { netEarningsFactor: 0.9235, ssRate: 0.124, medicareRate: 0.029, minNetEarnings: 400 },
  year: 2026,
  source: 'IRS Topic no. 554, Self-employment tax: 12.4% Social Security + 2.9% Medicare on 92.35% of net earnings',
  sourceUrl: 'https://www.irs.gov/taxtopics/tc554',
  reviewedOn: REVIEWED,
});

export const CAPITAL_LOSS_2026 = sourced({
  value: { limit: 3_000, limitMfs: 1_500, longTermAfterYears: 1 },
  year: 2026,
  source: 'IRS Topic no. 409, Capital gains and losses: long-term if held more than one year; $3,000 loss limit',
  sourceUrl: 'https://www.irs.gov/taxtopics/tc409',
  reviewedOn: REVIEWED,
});
