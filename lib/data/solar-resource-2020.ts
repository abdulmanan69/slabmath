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
 * Only these 19 states were fetched and checked before the API's public-key rate limit
 * stopped further calls. For the other 31 states and DC the tools ask the user for
 * peak sun hours from PVWatts (https://pvwatts.nlr.gov/) instead of guessing.
 * To add a state, query PVWatts v8 with the same inputs and add its row.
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
    AZ: { city: 'Phoenix', lat: 33.4484, lon: -112.074, psh: 6.54, kwhPerKw: 1755 },
    CA: { city: 'Los Angeles', lat: 34.0522, lon: -118.2437, psh: 6.08, kwhPerKw: 1677 },
    FL: { city: 'Orlando', lat: 28.5383, lon: -81.3792, psh: 5.63, kwhPerKw: 1544 },
    GA: { city: 'Atlanta', lat: 33.749, lon: -84.388, psh: 5.17, kwhPerKw: 1420 },
    IL: { city: 'Chicago', lat: 41.8781, lon: -87.6298, psh: 4.51, kwhPerKw: 1308 },
    IN: { city: 'Indianapolis', lat: 39.7684, lon: -86.1581, psh: 4.66, kwhPerKw: 1332 },
    MA: { city: 'Boston', lat: 42.3601, lon: -71.0589, psh: 4.7, kwhPerKw: 1302 },
    MD: { city: 'Baltimore', lat: 39.2904, lon: -76.6122, psh: 4.88, kwhPerKw: 1392 },
    MI: { city: 'Detroit', lat: 42.3314, lon: -83.0458, psh: 4.47, kwhPerKw: 1291 },
    MO: { city: 'Kansas City', lat: 39.0997, lon: -94.5786, psh: 5.03, kwhPerKw: 1433 },
    NC: { city: 'Charlotte', lat: 35.2271, lon: -80.8431, psh: 5.25, kwhPerKw: 1416 },
    NJ: { city: 'Newark', lat: 40.7357, lon: -74.1724, psh: 4.66, kwhPerKw: 1305 },
    NY: { city: 'New York', lat: 40.7128, lon: -74.006, psh: 4.5, kwhPerKw: 1291 },
    OH: { city: 'Columbus', lat: 39.9612, lon: -82.9988, psh: 4.54, kwhPerKw: 1296 },
    PA: { city: 'Philadelphia', lat: 39.9526, lon: -75.1652, psh: 4.79, kwhPerKw: 1356 },
    TN: { city: 'Nashville', lat: 36.1627, lon: -86.7816, psh: 4.82, kwhPerKw: 1338 },
    TX: { city: 'Dallas', lat: 32.7767, lon: -96.797, psh: 5.45, kwhPerKw: 1506 },
    VA: { city: 'Richmond', lat: 37.5407, lon: -77.436, psh: 4.95, kwhPerKw: 1353 },
    WA: { city: 'Seattle', lat: 47.6062, lon: -122.3321, psh: 3.95, kwhPerKw: 1088 },
  } as Record<string, SolarSite>,
  year: 2020,
  source:
    'NREL (now NLR) PVWatts v8 API on the National Solar Radiation Database PSM V3 TMY 2020; 1 kW, fixed roof mount, 20° tilt, 180° azimuth, 14% losses',
  sourceUrl: 'https://developer.nlr.gov/docs/solar/pvwatts/v8/',
  reviewedOn: '2026-11-28',
});
