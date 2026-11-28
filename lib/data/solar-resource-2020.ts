/**
 * Solar resource by state: NREL PVWatts v8 results for one major city per state.
 * DOE renamed NREL the National Laboratory of the Rockies (NLR) on Dec 1, 2025; its
 * tools now live on nlr.gov. Each figure is a live API response, fetched 2026-11-28, for a 1 kW
 * fixed roof-mount system, 20° tilt, facing due south, 14% system losses,
 * standard modules, on the NSRDB PSM V3 TMY 2020 weather file nearest the city.
 *
 * psh = solrad_annual: average daily sun on the panel plane, kWh/m²/day (peak sun hours).
 * kwhPerKw = ac_annual: AC kWh a year from 1 kW of panels.
 *
 * 49 states and DC are loaded. Alaska is not: PSM V3 GOES doesn't cover it, and PVWatts
 * falls back to the PSM V4 Polar tmy-2023 file, a different vintage. For Alaska the tools
 * ask the user for peak sun hours from PVWatts (https://pvwatts.nlr.gov/) instead of guessing.
 * To change a row, query PVWatts v8 with the same inputs. Every row's
 * weather_data_source must read "NSRDB PSM V3 GOES tmy-2020", so the module stays one vintage.
 */
import { sourced } from './sourced';

export interface SolarSite {
  city: string;
  lat: number;
  lon: number;
  /** Peak sun hours on a 20° south-facing roof, kWh/m²/day. */
  psh: number;
  /** PVWatts AC output per kW DC at 14% losses, kWh/yr. */
  kwhPerKw: number;
}

export const SOLAR_RESOURCE = sourced({
  value: {
    AL: { city: 'Birmingham', lat: 33.5186, lon: -86.8104, psh: 5.21, kwhPerKw: 1367 },
    AR: { city: 'Little Rock', lat: 34.7465, lon: -92.2896, psh: 5.18, kwhPerKw: 1373 },
    AZ: { city: 'Phoenix', lat: 33.4484, lon: -112.074, psh: 6.54, kwhPerKw: 1755 },
    CA: { city: 'Los Angeles', lat: 34.0522, lon: -118.2437, psh: 6.08, kwhPerKw: 1677 },
    CO: { city: 'Denver', lat: 39.7392, lon: -104.9903, psh: 5.66, kwhPerKw: 1595 },
    CT: { city: 'Hartford', lat: 41.7658, lon: -72.6734, psh: 4.61, kwhPerKw: 1252 },
    DC: { city: 'Washington', lat: 38.9072, lon: -77.0369, psh: 4.9, kwhPerKw: 1391 },
    DE: { city: 'Wilmington', lat: 39.7391, lon: -75.5398, psh: 4.8, kwhPerKw: 1364 },
    FL: { city: 'Orlando', lat: 28.5383, lon: -81.3792, psh: 5.63, kwhPerKw: 1544 },
    GA: { city: 'Atlanta', lat: 33.749, lon: -84.388, psh: 5.17, kwhPerKw: 1420 },
    HI: { city: 'Honolulu', lat: 21.3069, lon: -157.8583, psh: 5.82, kwhPerKw: 1622 },
    IA: { city: 'Des Moines', lat: 41.5868, lon: -93.625, psh: 4.75, kwhPerKw: 1367 },
    ID: { city: 'Boise', lat: 43.615, lon: -116.2023, psh: 5.22, kwhPerKw: 1468 },
    IL: { city: 'Chicago', lat: 41.8781, lon: -87.6298, psh: 4.51, kwhPerKw: 1308 },
    IN: { city: 'Indianapolis', lat: 39.7684, lon: -86.1581, psh: 4.66, kwhPerKw: 1332 },
    KS: { city: 'Wichita', lat: 37.6872, lon: -97.3301, psh: 5.39, kwhPerKw: 1526 },
    KY: { city: 'Louisville', lat: 38.2527, lon: -85.7585, psh: 4.79, kwhPerKw: 1343 },
    LA: { city: 'New Orleans', lat: 29.9511, lon: -90.0715, psh: 5.32, kwhPerKw: 1479 },
    MA: { city: 'Boston', lat: 42.3601, lon: -71.0589, psh: 4.7, kwhPerKw: 1302 },
    MD: { city: 'Baltimore', lat: 39.2904, lon: -76.6122, psh: 4.88, kwhPerKw: 1392 },
    ME: { city: 'Portland', lat: 43.6591, lon: -70.2568, psh: 4.55, kwhPerKw: 1319 },
    MI: { city: 'Detroit', lat: 42.3314, lon: -83.0458, psh: 4.47, kwhPerKw: 1291 },
    MN: { city: 'Minneapolis', lat: 44.9778, lon: -93.265, psh: 4.61, kwhPerKw: 1333 },
    MO: { city: 'Kansas City', lat: 39.0997, lon: -94.5786, psh: 5.03, kwhPerKw: 1433 },
    MS: { city: 'Jackson', lat: 32.2988, lon: -90.1848, psh: 5.26, kwhPerKw: 1414 },
    MT: { city: 'Billings', lat: 45.7833, lon: -108.5007, psh: 4.76, kwhPerKw: 1344 },
    NC: { city: 'Charlotte', lat: 35.2271, lon: -80.8431, psh: 5.25, kwhPerKw: 1416 },
    ND: { city: 'Fargo', lat: 46.8772, lon: -96.7898, psh: 4.45, kwhPerKw: 1294 },
    NE: { city: 'Omaha', lat: 41.2565, lon: -95.9345, psh: 4.98, kwhPerKw: 1423 },
    NH: { city: 'Manchester', lat: 42.9956, lon: -71.4548, psh: 4.58, kwhPerKw: 1258 },
    NJ: { city: 'Newark', lat: 40.7357, lon: -74.1724, psh: 4.66, kwhPerKw: 1305 },
    NM: { city: 'Albuquerque', lat: 35.0844, lon: -106.6504, psh: 6.42, kwhPerKw: 1779 },
    NV: { city: 'Las Vegas', lat: 36.1699, lon: -115.1398, psh: 6.41, kwhPerKw: 1753 },
    NY: { city: 'New York', lat: 40.7128, lon: -74.006, psh: 4.5, kwhPerKw: 1291 },
    OH: { city: 'Columbus', lat: 39.9612, lon: -82.9988, psh: 4.54, kwhPerKw: 1296 },
    OK: { city: 'Oklahoma City', lat: 35.4676, lon: -97.5164, psh: 5.5, kwhPerKw: 1542 },
    OR: { city: 'Portland', lat: 45.5152, lon: -122.6784, psh: 4.06, kwhPerKw: 1121 },
    PA: { city: 'Philadelphia', lat: 39.9526, lon: -75.1652, psh: 4.79, kwhPerKw: 1356 },
    RI: { city: 'Providence', lat: 41.824, lon: -71.4128, psh: 4.7, kwhPerKw: 1294 },
    SC: { city: 'Columbia', lat: 34.0007, lon: -81.0348, psh: 5.29, kwhPerKw: 1446 },
    SD: { city: 'Sioux Falls', lat: 43.5446, lon: -96.7311, psh: 4.86, kwhPerKw: 1409 },
    TN: { city: 'Nashville', lat: 36.1627, lon: -86.7816, psh: 4.82, kwhPerKw: 1338 },
    TX: { city: 'Dallas', lat: 32.7767, lon: -96.797, psh: 5.45, kwhPerKw: 1506 },
    UT: { city: 'Salt Lake City', lat: 40.7608, lon: -111.891, psh: 5.39, kwhPerKw: 1484 },
    VA: { city: 'Richmond', lat: 37.5407, lon: -77.436, psh: 4.95, kwhPerKw: 1353 },
    VT: { city: 'Burlington', lat: 44.4759, lon: -73.2121, psh: 4.36, kwhPerKw: 1222 },
    WA: { city: 'Seattle', lat: 47.6062, lon: -122.3321, psh: 3.95, kwhPerKw: 1088 },
    WI: { city: 'Milwaukee', lat: 43.0389, lon: -87.9065, psh: 4.58, kwhPerKw: 1334 },
    WV: { city: 'Charleston', lat: 38.3498, lon: -81.6326, psh: 4.57, kwhPerKw: 1219 },
    WY: { city: 'Cheyenne', lat: 41.14, lon: -104.8202, psh: 5.36, kwhPerKw: 1533 },
  } as Record<string, SolarSite>,
  year: 2020,
  source:
    'NREL (now NLR) PVWatts v8 API on the National Solar Radiation Database PSM V3 TMY 2020; 1 kW, fixed roof mount, 20° tilt, 180° azimuth, 14% losses',
  sourceUrl: 'https://developer.nlr.gov/docs/solar/pvwatts/v8/',
  reviewedOn: '2026-11-28',
});
