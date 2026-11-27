/**
 * Solar math: system sizing, yearly savings and payback. Pure functions, no DOM.
 * Panels a person buys round UP. Money is never rounded inside the math; the
 * configs format it for display.
 */
import { ceilSafe } from '../concrete';

export const DAYS_PER_YEAR = 365;
export const SQFT_PER_SQM = 10.7639;
/** Standard test conditions: 1,000 W/m². Panel area (m²) = watts / (1,000 × efficiency). */
export const STC_W_PER_SQM = 1000;

/**
 * Default share of sunlight energy lost between the panel rating and the AC meter:
 * heat, inverter, wiring, soiling, mismatch. 23% (an overall derate of 0.77) lands
 * within a few percent of NREL PVWatts v8 output for every state city in
 * lib/data/solar-resource-2020.ts (see the test).
 */
export const DEFAULT_LOSSES_PCT = 23;

/**
 * Default yearly output loss as panels age. NREL's review of nearly 2,000 field
 * measurements found a median of 0.5% a year (Jordan & Kurtz, 2012, OSTI 1045052).
 */
export const DEFAULT_DEGRADATION_PCT = 0.5;
export const DEGRADATION_SOURCE_URL = 'https://www.osti.gov/biblio/1045052';

/** Official per-address production calculator, named in notes when a state has no loaded figure. */
export const PVWATTS_URL = 'https://pvwatts.nlr.gov/';

export const STATES = [
  { code: 'AL', name: 'Alabama' },
  { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },
  { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },
  { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },
  { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },
  { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },
  { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },
  { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },
  { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },
  { code: 'WY', name: 'Wyoming' },
] as const;

export type StateCode = (typeof STATES)[number]['code'];

export function stateName(code: string): string {
  return STATES.find((s) => s.code === code)?.name ?? code;
}

/** A state's NREL figure, as stored in lib/data/solar-resource-*.ts. */
export interface SunSite {
  city: string;
  psh: number;
  kwhPerKw: number;
}

/** Select options for every state. States without an NREL figure say so in the label. */
export function stateOptions(sites: Record<string, SunSite>): { value: string; label: string }[] {
  return STATES.map((s) => ({ value: s.code, label: sites[s.code] ? s.name : `${s.name} (enter sun hours)` }));
}

export type SunHours =
  | { ok: true; psh: number; from: 'user' | 'nrel'; site?: SunSite }
  | { ok: false; error: string };

/**
 * The user's peak sun hours win. Otherwise the state's NREL figure, or a form-level error
 * asking for one (form-level so it shows as soon as the state changes, before the field is touched).
 */
export function resolveSunHours(state: string, override: number, sites: Record<string, SunSite>): SunHours {
  const site = sites[state];
  if (override > 0) return { ok: true, psh: override, from: 'user', site };
  if (site) return { ok: true, psh: site.psh, from: 'nrel', site };
  return {
    ok: false,
    error: `NREL sun-hour figures for ${stateName(state)} aren't loaded here. Look up your address in PVWatts (pvwatts.nlr.gov) and enter its peak sun hours.`,
  };
}

/** AC kWh a year from 1 kW of panels: peak sun hours × 365 × (1 − losses). */
export function kwhPerKwYear(peakSunHours: number, lossesPct: number): number {
  return peakSunHours * DAYS_PER_YEAR * (1 - lossesPct / 100);
}

/** Footprint of one panel in square feet, from its rating and efficiency. */
export function panelAreaSqFt(panelWatts: number, efficiencyPct: number): number {
  return (panelWatts / (STC_W_PER_SQM * (efficiencyPct / 100))) * SQFT_PER_SQM;
}

/* ---------------- Sizing ---------------- */

export interface SizingInput {
  annualKwh: number;
  /** Share of annual use to cover, percent. */
  offsetPct: number;
  peakSunHours: number;
  lossesPct: number;
  panelWatts: number;
  efficiencyPct: number;
}

export interface SizingResult {
  targetKwh: number;
  kwhPerKw: number;
  /** kW DC needed to hit the target exactly. */
  systemKwExact: number;
  /** Whole panels, rounded up. */
  panels: number;
  /** kW DC of the whole-panel system. */
  systemKw: number;
  /** Yearly AC output of the whole-panel system. */
  annualKwh: number;
  /** Share of annual use the whole-panel system covers, percent. */
  offsetPct: number;
  panelSqFt: number;
  /** Panel footprint, rounded up to a whole square foot. Excludes setbacks and walkways. */
  arraySqFt: number;
}

export function sizeSystem(i: SizingInput): SizingResult {
  const targetKwh = i.annualKwh * (i.offsetPct / 100);
  const kwhPerKw = kwhPerKwYear(i.peakSunHours, i.lossesPct);
  const systemKwExact = targetKwh / kwhPerKw;
  const panels = Math.max(1, ceilSafe((systemKwExact * 1000) / i.panelWatts));
  const systemKw = (panels * i.panelWatts) / 1000;
  const annualKwh = systemKw * kwhPerKw;
  const panelSqFt = panelAreaSqFt(i.panelWatts, i.efficiencyPct);
  return {
    targetKwh,
    kwhPerKw,
    systemKwExact,
    panels,
    systemKw,
    annualKwh,
    offsetPct: (annualKwh / i.annualKwh) * 100,
    panelSqFt,
    arraySqFt: ceilSafe(panels * panelSqFt),
  };
}

/* ---------------- Savings ---------------- */

export interface SavingsInput {
  systemKw: number;
  peakSunHours: number;
  lossesPct: number;
  /** Year-one retail rate, cents per kWh. */
  rateCents: number;
  /** Yearly rate increase, percent. */
  escalationPct: number;
  /** Bill credit per solar kWh as a share of the retail rate, percent. 100 = full retail net metering. */
  creditSharePct: number;
  /** Yearly output loss, percent. */
  degradationPct: number;
  years: number;
}

export interface SavingsYear {
  year: number;
  kwh: number;
  rateCents: number;
  savings: number;
  cumulative: number;
}

export function savingsByYear(i: SavingsInput): SavingsYear[] {
  const firstKwh = i.systemKw * kwhPerKwYear(i.peakSunHours, i.lossesPct);
  const rows: SavingsYear[] = [];
  let cumulative = 0;
  for (let n = 1; n <= i.years; n++) {
    const kwh = firstKwh * (1 - i.degradationPct / 100) ** (n - 1);
    const rateCents = i.rateCents * (1 + i.escalationPct / 100) ** (n - 1);
    const savings = (kwh * rateCents * (i.creditSharePct / 100)) / 100;
    cumulative += savings;
    rows.push({ year: n, kwh, rateCents, savings, cumulative });
  }
  return rows;
}

/* ---------------- Payback ---------------- */

export interface PaybackInput {
  systemKw: number;
  /** Installed price before incentives, dollars per DC watt. */
  costPerWatt: number;
  /** Rebates, credits and grants, dollars. */
  incentives: number;
  /** Bill savings in year one, dollars. */
  firstYearSavings: number;
  escalationPct: number;
  degradationPct: number;
  years: number;
}

export interface PaybackYear {
  year: number;
  savings: number;
  cumulative: number;
  /** Cumulative savings minus net cost. Negative until payback. */
  net: number;
}

export interface PaybackResult {
  grossCost: number;
  netCost: number;
  rows: PaybackYear[];
  /** Fractional years to break even, or null if it doesn't happen within the horizon. */
  paybackYears: number | null;
  totalSavings: number;
  netGain: number;
  /** Simple ROI over the horizon, percent: (total savings − net cost) / net cost. */
  roiPct: number;
}

export function solarPayback(i: PaybackInput): PaybackResult {
  const grossCost = i.systemKw * 1000 * i.costPerWatt;
  const netCost = grossCost - i.incentives;
  const growth = (1 + i.escalationPct / 100) * (1 - i.degradationPct / 100);
  const rows: PaybackYear[] = [];
  let cumulative = 0;
  let paybackYears: number | null = null;
  for (let n = 1; n <= i.years; n++) {
    const savings = i.firstYearSavings * growth ** (n - 1);
    const before = cumulative;
    cumulative += savings;
    if (paybackYears === null && cumulative >= netCost && savings > 0) {
      paybackYears = n - 1 + Math.max(0, netCost - before) / savings;
    }
    rows.push({ year: n, savings, cumulative, net: cumulative - netCost });
  }
  const totalSavings = cumulative;
  const netGain = totalSavings - netCost;
  return { grossCost, netCost, rows, paybackYears, totalSavings, netGain, roiPct: (netGain / netCost) * 100 };
}

/* ---------------- Table aggregation ---------------- */

export interface YearBucket {
  label: string;
  firstYear: number;
  lastYear: number;
  savings: number;
  /** Value at the end of the bucket. */
  cumulative: number;
  net: number;
}

/** Groups yearly rows into at most `maxRows` buckets of equal width (the last may be shorter). */
export function bucketYears(rows: PaybackYear[], maxRows = 30): YearBucket[] {
  if (rows.length === 0) return [];
  const width = Math.max(1, Math.ceil(rows.length / maxRows));
  const out: YearBucket[] = [];
  for (let start = 0; start < rows.length; start += width) {
    const chunk = rows.slice(start, start + width);
    const first = chunk[0];
    const last = chunk[chunk.length - 1];
    out.push({
      label: first.year === last.year ? `${first.year}` : `${first.year}–${last.year}`,
      firstYear: first.year,
      lastYear: last.year,
      savings: chunk.reduce((s, r) => s + r.savings, 0),
      cumulative: last.cumulative,
      net: last.net,
    });
  }
  return out;
}
