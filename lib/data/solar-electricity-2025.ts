/**
 * Residential electricity figures for 2025, the latest full year EIA has
 * published (Electric Power Annual 2025, released Oct 21, 2026, values final).
 * Used by the solar savings tool for the state rate default and by the solar
 * tools for the usage and escalation defaults. Every value is an editable default.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

/** Table 2.10, residential column, Year 2025. Cents per kWh. */
export const RESIDENTIAL_PRICE_CENTS = sourced({
  value: {
    AL: 16.09,
    AK: 26.11,
    AZ: 15.26,
    AR: 12.87,
    CA: 31.35,
    CO: 15.69,
    CT: 29.31,
    DE: 17.15,
    DC: 21.92,
    FL: 15.21,
    GA: 14.74,
    HI: 40.4,
    ID: 11.83,
    IL: 17.67,
    IN: 15.96,
    IA: 13.62,
    KS: 14.44,
    KY: 13.13,
    LA: 12.52,
    ME: 27.69,
    MD: 19.53,
    MA: 30.41,
    MI: 20.03,
    MN: 15.83,
    MS: 14.03,
    MO: 13.3,
    MT: 12.99,
    NE: 12.05,
    NV: 13.26,
    NH: 24.53,
    NJ: 22.48,
    NM: 14.85,
    NY: 26.39,
    NC: 14,
    ND: 11.82,
    OH: 16.9,
    OK: 13.21,
    OR: 15.46,
    PA: 19.29,
    RI: 29.48,
    SC: 15.12,
    SD: 13.32,
    TN: 13.22,
    TX: 15.4,
    UT: 13.02,
    VT: 22.79,
    VA: 15.28,
    WA: 13.17,
    WV: 15.39,
    WI: 18.08,
    WY: 13.37,
    US: 17.23,
  } as Record<string, number>,
  year: 2025,
  source:
    'U.S. Energy Information Administration, Electric Power Annual 2025, Table 2.10: Average Price of Electricity to Ultimate Customers by End-Use Sector, by State, 2025 and 2024 (residential, cents/kWh)',
  sourceUrl: 'https://www.eia.gov/electricity/annual/table.php?t=epa_02_10.html',
  reviewedOn: REVIEWED,
});

/**
 * U.S. residential price growth, 2015 to 2025: 12.65 to 17.23 cents/kWh.
 * (17.23 / 12.65)^(1/10) - 1 = 3.14% a year, compound. The tools default to 3%.
 */
export const US_RESIDENTIAL_PRICE_GROWTH = sourced({
  value: { from: 12.65, fromYear: 2015, to: 17.23, toYear: 2025, cagrPct: 3.14 },
  year: 2025,
  source:
    'U.S. Energy Information Administration, Electric Power Annual 2025, Table 2.7: Average Price of Electricity to Ultimate Customers, Total by End-Use Sector, 2015 - December 2025 (residential)',
  sourceUrl: 'https://www.eia.gov/electricity/annual/table.php?t=epa_02_07.html',
  reviewedOn: REVIEWED,
});

/**
 * Average electricity bought per U.S. residential customer in 2025:
 * 1,519,150,969 MWh residential sales (Table 2.2) / 144,800,940 residential
 * customers (Table 2.1) = 10,491 kWh. Homes that already have solar buy less.
 */
export const US_AVG_RESIDENTIAL_KWH = sourced({
  value: { kwh: 10491, salesMwh: 1519150969, customers: 144800940 },
  year: 2025,
  source:
    'U.S. Energy Information Administration, Electric Power Annual 2025, Table 2.2 (residential sales, MWh) and Table 2.1 (residential customers), 2025',
  sourceUrl: 'https://www.eia.gov/electricity/annual/table.php?t=epa_02_02.html',
  reviewedOn: REVIEWED,
});
