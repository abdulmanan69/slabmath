/**
 * Residential solar price and hardware figures for systems installed in 2025,
 * from Lawrence Berkeley National Laboratory's U.S. Distributed Solar and Storage
 * Data, 2026 Data Update (August 2026), funded by the U.S. Department of Energy.
 * Prices are host-owned, stand-alone PV, before incentives, in 2025 dollars per DC watt.
 * Every value is an editable default in the solar tools.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';
const LBNL_2026_UPDATE =
  'https://eta-publications.lbl.gov/sites/default/files/2026-08/distributed_solar_storage-2026_data_update_final.pdf';

/** Slide 8, "Median Installed Price and 20th/80th Percentiles (2025$/WDC)", 2025 bars. */
export const RESIDENTIAL_PRICE_PER_WATT = sourced({
  value: { allHostOwned: 3.6, cashPurchase: 3.0, loanFinanced: 4.5, allHostOwned2024: 4.1 },
  year: 2025,
  source: 'Lawrence Berkeley National Laboratory, U.S. Distributed Solar and Storage Data: 2026 Data Update, slide 8 (residential median installed price, 2025 installs)',
  sourceUrl: LBNL_2026_UPDATE,
  reviewedOn: REVIEWED,
});

/** Slide 4: "The median U.S. residential system size was 7.7 kW in 2025." */
export const RESIDENTIAL_MEDIAN_SYSTEM_KW = sourced({
  value: 7.7,
  year: 2025,
  source: 'Lawrence Berkeley National Laboratory, U.S. Distributed Solar and Storage Data: 2026 Data Update, slide 4 (median residential system size, 2025)',
  sourceUrl: LBNL_2026_UPDATE,
  reviewedOn: REVIEWED,
});

/** Slide 27: median residential module efficiency, 2025. Used for panel area. */
export const RESIDENTIAL_MODULE_EFFICIENCY_PCT = sourced({
  value: 21.3,
  year: 2025,
  source: 'Lawrence Berkeley National Laboratory, U.S. Distributed Solar and Storage Data: 2026 Data Update, slide 27 (median residential module efficiency, 2025)',
  sourceUrl: LBNL_2026_UPDATE,
  reviewedOn: REVIEWED,
});

/**
 * Page 5: residential storage attachment rose from 25% of installs in 2024 to 37% in 2025.
 * Page 6: median residential battery 13.5 kWh in 2025.
 * Page 9: among cash purchases, paired PV+storage medians ran $2.1/W (of PV) above stand-alone PV.
 */
export const RESIDENTIAL_STORAGE = sourced({
  value: { attachmentPct: 37, attachmentPct2024: 25, medianKwh: 13.5, cashPremiumPerWatt: 2.1 },
  year: 2025,
  source: 'Lawrence Berkeley National Laboratory, U.S. Distributed Solar and Storage Data: 2026 Data Update, pages 5, 6 and 9 (residential storage, 2025)',
  sourceUrl: LBNL_2026_UPDATE,
  reviewedOn: REVIEWED,
});

/** Slide 28: residential roof-coverage ratio in 2025, 20th-80th percentile and medians. */
export const RESIDENTIAL_ROOF_COVERAGE = sourced({
  value: { lowPct: 16, highPct: 39, singleStoryMedianPct: 22, multiStoryMedianPct: 31 },
  year: 2025,
  source: 'Lawrence Berkeley National Laboratory, U.S. Distributed Solar and Storage Data: 2026 Data Update, slide 28 (residential roof-coverage ratio, 2025)',
  sourceUrl: LBNL_2026_UPDATE,
  reviewedOn: REVIEWED,
});
