/**
 * State income tax on wages for tax year 2026. One module = one year (2026).
 * Only two kinds are modeled, each checked on the state's own .gov site:
 * - 'none': the state has no income tax on wages.
 * - 'flat': one rate on taxable income, with an optional zero bracket (MS, OH) or surtax (MA).
 * Every other state (and DC, and any state we could not verify) falls back to a
 * user-entered effective rate in the calculator.
 * State exemptions, standard deductions, credits and local income taxes are not modeled.
 */
import { sourced, type Sourced } from './sourced';

export type StateRule =
  | { kind: 'none' }
  | {
      kind: 'flat';
      /** Decimal rate, 0.0495 = 4.95%. */
      rate: number;
      /** Income at or under this amount is taxed at 0%. */
      zeroUpTo?: number;
      /** Tax owed at the zero-bracket edge before the rate applies (Ohio: $332). */
      baseAtZero?: number;
      /** Extra rate on income over a threshold (Massachusetts 4% surtax). */
      surtax?: { over: number; rate: number };
    };

const R = '2026-11-28';
const none = (source: string, sourceUrl: string, note?: string): Sourced<StateRule> =>
  sourced<StateRule>({ value: { kind: 'none' }, year: 2026, source, sourceUrl, reviewedOn: R, note });
const flat = (rule: Omit<Extract<StateRule, { kind: 'flat' }>, 'kind'>, source: string, sourceUrl: string, note?: string): Sourced<StateRule> =>
  sourced<StateRule>({ value: { kind: 'flat', ...rule }, year: 2026, source, sourceUrl, reviewedOn: R, note });

export const STATE_RULES_2026: Record<string, Sourced<StateRule>> = {
  // ---- No income tax on wages ----
  AK: none('Alaska Department of Revenue, Tax Division annual report: individual income tax repealed', 'https://tax.alaska.gov/programs/programs/reports/AnnualReport.aspx?Year=2024'),
  NV: none('Nevada Department of Taxation, Income tax in Nevada', 'https://tax.nv.gov/about-nevada-department-of-taxation/income-tax-in-nevada/'),
  NH: none(
    'New Hampshire Department of Revenue Administration, Interest and Dividends Tax',
    'https://www.revenue.nh.gov/taxes-glance/interest-dividends-tax',
    'No tax on W-2 wages. The interest and dividends tax was repealed for taxable periods beginning after December 31, 2024.',
  ),
  SD: none('South Dakota Department of Revenue, Individual taxes', 'https://dor.sd.gov/individuals/taxes/'),
  TN: none('Tennessee Department of Revenue, GEN-34 Income Tax Withholding', 'https://revenue.support.tn.gov/hc/en-us/articles/360057595051-GEN-34-Income-Tax-Withholding'),
  TX: none('Texas.gov, Texas business taxes: no state personal income tax', 'https://www.texas.gov/business-taxes/taxes'),
  WA: none(
    'Washington Department of Revenue, Income tax',
    'https://dor.wa.gov/taxes-rates/income-tax',
    'No individual income tax on wages. Washington taxes long-term capital gains separately.',
  ),
  WY: none('State of Wyoming, About Wyoming: no individual income tax', 'https://www.wyo.gov/about-wyoming'),

  // ---- Flat rate ----
  AZ: flat({ rate: 0.025 }, 'Arizona Revised Statutes 43-1011(A)(9): 2.5% of taxable income', 'https://www.azleg.gov/ars/43/01011.01.htm'),
  CO: flat({ rate: 0.044 }, 'Colorado DOR, DR 1098, 2026 Colorado Withholding Worksheet for Employers: 4.40%', 'https://tax.colorado.gov/sites/default/files/documents/DR_1098_Colorado_Withholding_Worksheet_for_Employees.pdf'),
  GA: flat({ rate: 0.0499 }, 'Georgia DOR, Important tax updates: 2026 flat rate of 4.99%', 'https://dor.georgia.gov/taxes/important-tax-updates'),
  IL: flat({ rate: 0.0495 }, 'Illinois DOR, IL-700-T withholding tables effective January 1, 2026: 4.95%', 'https://tax.illinois.gov/forms/withholding/currentyear/il-700-t-withholding-guide-tables.html'),
  IN: flat(
    { rate: 0.0295 },
    'Indiana DOR, Rates, fees and penalties: 2026 individual rate 2.95%',
    'https://www.in.gov/dor/resources/tax-rates-and-reports/rates-fees-and-penalties/',
    'County income taxes are extra and not included.',
  ),
  IA: flat({ rate: 0.038 }, 'Iowa Department of Revenue, 2026 individual income tax rate announcement: flat 3.8%', 'https://revenue.iowa.gov/press-release/2025-10-21/idr-announces-2026-individual-income-tax-and-interest-rates'),
  KY: flat({ rate: 0.035 }, 'Kentucky DOR, 2026 Withholding Formula: 3.5% of taxable income', 'https://revenue.ky.gov/Forms/2026%20Withholding%20Formula.pdf'),
  LA: flat({ rate: 0.03 }, 'Louisiana DOR, Revenue Information Bulletin 25-012: flat 3% for tax years 2025 and after', 'https://dam.ldr.la.gov/lawspolicies/RIB-25-012-Louisiana-Individual-Income-Tax-Reform-1.pdf'),
  MA: flat(
    { rate: 0.05, surtax: { over: 1_107_750, rate: 0.04 } },
    'Massachusetts DOR, Tax rates: 5.00%, plus 4% surtax over $1,107,750 for tax year 2026',
    'https://www.mass.gov/info-details/tax-rates',
  ),
  MI: flat(
    { rate: 0.0425 },
    'Michigan Treasury notice: 4.25% income tax rate for the 2026 tax year',
    'https://www.michigan.gov/treasury/reference/taxpayer-notices/2026/04/15/425-income-tax-rate-for-individuals-and-fiduciaries-in-2026-tax-year',
    'City income taxes (for example Detroit) are extra and not included.',
  ),
  MS: flat({ rate: 0.04, zeroUpTo: 10_000 }, 'Mississippi DOR, Tax rates: tax year 2026, 0% on the first $10,000 and 4% on the excess', 'https://www.dor.ms.gov/individual/tax-rates'),
  NC: flat({ rate: 0.0399 }, 'North Carolina DOR, Tax rate schedules: 3.99% for taxable years after 2025', 'https://www.ncdor.gov/taxes-forms/individual-income-tax/tax-rate-schedules'),
  OH: flat(
    { rate: 0.0275, zeroUpTo: 26_050, baseAtZero: 332 },
    'Ohio Department of Taxation, 2026 IT 1040 booklet (draft): 0% to $26,050, then $332 plus 2.75% of the excess',
    'https://dam.assets.ohio.gov/image/upload/tax.ohio.gov/forms/DRAFTS/2026/it1040-booklet-draft.pdf',
    'Read from the draft 2026 booklet. Municipal income taxes are extra and not included.',
  ),
  PA: flat({ rate: 0.0307 }, 'Pennsylvania DOR, Current tax rates: personal income tax 3.07%', 'https://www.pa.gov/agencies/revenue/resources/tax-rates'),
  UT: flat(
    { rate: 0.0445 },
    'Utah State Tax Commission, Pub 14 withholding schedules revised for the 4.45% income tax rate',
    'https://tax.utah.gov/forms-pubs/pub-14/',
  ),
};

/** All 50 states plus DC, in selector order. */
export const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

/** Where to find a state's tax agency when we fall back to a user-entered rate. */
export const STATE_AGENCY_DIRECTORY = sourced({
  value: 'https://www.irs.gov/businesses/small-businesses-self-employed/state-government-websites',
  year: 2026,
  source: 'IRS, State government websites (links to each state, including taxation)',
  sourceUrl: 'https://www.irs.gov/businesses/small-businesses-self-employed/state-government-websites',
  reviewedOn: R,
});
