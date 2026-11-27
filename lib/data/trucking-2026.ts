/**
 * Trucking figures for 2026: the EIA weekly diesel price used as the default
 * fuel input, and the federal rule numbers the trucking copy cites.
 * Every value checked against the primary source on reviewedOn.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

const EIA_WEEKLY_DIESEL_URL = 'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EMD_EPD2D_PTE_NUS_DPG&f=W';

/** U.S. average retail price of No. 2 diesel, all taxes included. Editable default in every trucking tool. */
export const DIESEL_US_WEEKLY = sourced({
  value: { pricePerGal: 5.695, weekOf: '2026-11-23', weekLabel: 'Nov 23, 2026' },
  year: 2026,
  source: 'U.S. Energy Information Administration, Weekly U.S. No 2 Diesel Retail Prices (series EMD_EPD2D_PTE_NUS_DPG), week of Nov 23, 2026',
  sourceUrl: EIA_WEEKLY_DIESEL_URL,
  reviewedOn: REVIEWED,
});

/** Same week, by PADD region, from the Gasoline and Diesel Fuel Update released Nov 24, 2026. */
export const DIESEL_BY_REGION = sourced({
  value: [
    { region: 'U.S. average', pricePerGal: 5.695, changeYearAgo: 1.864 },
    { region: 'East Coast', pricePerGal: 5.619, changeYearAgo: 1.757 },
    { region: 'New England', pricePerGal: 6.064, changeYearAgo: 2.007 },
    { region: 'Central Atlantic', pricePerGal: 6.146, changeYearAgo: 2.136 },
    { region: 'Lower Atlantic', pricePerGal: 5.378, changeYearAgo: 1.589 },
    { region: 'Midwest', pricePerGal: 5.671, changeYearAgo: 1.821 },
    { region: 'Gulf Coast', pricePerGal: 5.294, changeYearAgo: 1.835 },
    { region: 'Rocky Mountain', pricePerGal: 5.772, changeYearAgo: 2.049 },
    { region: 'West Coast', pricePerGal: 6.709, changeYearAgo: 2.195 },
    { region: 'West Coast less California', pricePerGal: 6.079, changeYearAgo: 1.971 },
    { region: 'California', pricePerGal: 7.436, changeYearAgo: 2.453 },
  ],
  year: 2026,
  source: 'U.S. Energy Information Administration, Gasoline and Diesel Fuel Update, on-highway diesel prices for Nov 23, 2026',
  sourceUrl: 'https://www.eia.gov/petroleum/gasdiesel/',
  reviewedOn: REVIEWED,
});

/** Special M&IE per diem for the transportation industry, travel on or after Oct 1, 2026. */
export const PER_DIEM_TRANSPORTATION = sourced({
  value: { conusPerDay: 80, oconusPerDay: 86, effective: '2026-10-01' },
  year: 2026,
  source: 'IRS Notice 2026-60, 2026-2027 Special Per Diem Rates (Internal Revenue Bulletin 2026-43)',
  sourceUrl: 'https://www.irs.gov/irb/2026-43_irb',
  reviewedOn: REVIEWED,
});

/** Share of meal costs deductible for drivers under DOT hours-of-service limits (IRC 274(n)(3)). */
export const MEAL_DEDUCTION_HOS_PCT = sourced({
  value: 80,
  year: 2026,
  source: 'IRS Publication 463, Individuals subject to "hours of service" limits',
  sourceUrl: 'https://www.irs.gov/publications/p463',
  reviewedOn: REVIEWED,
});

/** Heavy highway vehicle use tax (Form 2290) for the July 1, 2026 to June 30, 2027 period. */
export const HVUT = sourced({
  value: { taxableGrossWeightThresholdLb: 55000, fullPeriodTax80kLb: 550, suspensionMiles: 5000, periodStart: '2026-07-01', periodEnd: '2027-06-30', dueFirstUsedJuly: '2026-08-31' },
  year: 2026,
  source: 'IRS Instructions for Form 2290 (Rev. July 2026)',
  sourceUrl: 'https://www.irs.gov/instructions/i2290',
  reviewedOn: REVIEWED,
});

/** Property-carrying driver hours of service. */
export const HOURS_OF_SERVICE = sourced({
  value: { offDutyBeforeShiftHr: 10, drivingLimitHr: 11, dutyWindowHr: 14, breakAfterDrivingHr: 8, breakMin: 30, limit7DayHr: 60, limit8DayHr: 70, restartHr: 34 },
  year: 2026,
  source: '49 CFR 395.3, Maximum driving time for property-carrying vehicles',
  sourceUrl: 'https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-395/section-395.3',
  reviewedOn: REVIEWED,
});

/** Broker transaction records: each party may review; kept 3 years. */
export const BROKER_RECORDS = sourced({
  value: { retentionYears: 3, partiesMayReview: true },
  year: 2026,
  source: '49 CFR 371.3, Records to be kept by brokers',
  sourceUrl: 'https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-371/subpart-A/section-371.3',
  reviewedOn: REVIEWED,
});

/** IFTA quarterly return due dates (quarter end -> due). Weekend or holiday moves to the next business day. */
export const IFTA_DUE_DATES = sourced({
  value: [
    { quarter: 'Jan-Mar', due: 'April 30' },
    { quarter: 'Apr-Jun', due: 'July 31' },
    { quarter: 'Jul-Sep', due: 'October 31' },
    { quarter: 'Oct-Dec', due: 'January 31' },
  ],
  year: 2026,
  source: 'Colorado Department of Revenue, IFTA filing information',
  sourceUrl: 'https://tax.colorado.gov/IFTA-filing-information',
  reviewedOn: REVIEWED,
});
