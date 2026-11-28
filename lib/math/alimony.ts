/**
 * Alimony math. Pure functions, no I/O.
 * Every formula input comes from lib/data/legal-alimony-2026.ts. Returns { kind: 'none' }
 * where the statute leaves the amount to the court.
 */
import { CO_GUIDELINES, CO_TERM_TABLE, FL_ALIMONY, IL_GUIDELINES, MA_ALIMONY, TX_MAINTENANCE } from '../data/legal-alimony-2026';
import { ALIMONY_STATUTES } from '../data/legal-alimony-statutes-2026';
import { stateName } from './legal-common';

export { stateName };

/* =============================== Alimony =============================== */

export const AL_SUPPORTED = ['IL', 'CO', 'TX', 'MA', 'FL'] as const;

export interface AlimonyInput {
  state: string;
  higherGross: number;
  lowerGross: number;
  higherNet: number;
  lowerNet: number;
  years: number;
  months: number;
  /** Illinois: payer already owes child support or maintenance from a prior relationship. */
  priorSupport: boolean;
}

export type AlimonyResult =
  | {
      kind: 'formula' | 'cap';
      /** formula: the guideline amount. cap: the most the statute allows. */
      monthly: number;
      /** Massachusetts gives a 30-35% range: the low end. */
      monthlyLow?: number;
      /** Months of payments (formula) or the most allowed (cap). null = no fixed limit. */
      termMonths: number | null;
      termText: string;
      method: string;
      notes: string[];
    }
  | { kind: 'none'; title: string; reason: string; link: { url: string; label: string }; termText?: string; notes: string[] };

const alLink = (code: string) => {
  const l = ALIMONY_STATUTES[code];
  return { url: l.sourceUrl, label: l.value.label };
};

const fmtTerm = (m: number) => {
  const r = Math.round(m * 10) / 10;
  return `${r.toLocaleString('en-US', { maximumFractionDigits: 1 })} months (${(r / 12).toLocaleString('en-US', { maximumFractionDigits: 2 })} years)`;
};

/** Illinois duration factor for a marriage length in years (750 ILCS 5/504(b-1)(1)(B)); null at 20+ years. */
export function ilDurationFactor(lengthYears: number): number | null {
  if (lengthYears >= 20) return null;
  return IL_GUIDELINES.value.durationFactors[Math.floor(lengthYears + 1e-9)];
}

/** Illinois guideline maintenance, annual, on net incomes. */
export function ilAmount(payorNet: number, payeeNet: number): number {
  const G = IL_GUIDELINES.value;
  const raw = payorNet * G.payorShare - payeeNet * G.payeeShare;
  const cap = G.combinedNetCap * (payorNet + payeeNet) - payeeNet;
  return Math.max(0, Math.min(raw, cap));
}

/** Colorado advisory term in months for 36-240 months of marriage; null outside the table. */
export function coTerm(marriageMonths: number): number | null {
  const G = CO_GUIDELINES.value;
  const m = Math.floor(marriageMonths);
  if (m < G.minMonths || m > G.maxTableMonths) return null;
  return CO_TERM_TABLE.value[m - G.minMonths];
}

/** Colorado advisory amount, monthly, for a non-deductible order. */
export function coAmount(higherMonthly: number, lowerMonthly: number): number {
  const G = CO_GUIDELINES.value;
  const combined = higherMonthly + lowerMonthly;
  const f = Math.max(0, G.combinedShare * combined - lowerMonthly);
  return f * (combined <= G.lowFactorMaxMonthly ? G.nonDeductibleLowFactor : G.nonDeductibleHighFactor);
}

/** Texas maximum length in years by marriage length, 8.054(a)(1). */
export function txMaxYears(lengthYears: number): { years: number | null; text: string } {
  const L = TX_MAINTENANCE.value.yearsLimits;
  if (lengthYears < 10) {
    return { years: null, text: 'Under 10 years married: only with a family-violence conviction (5-year limit) or a disability (no fixed limit)' };
  }
  if (lengthYears === 20) return { years: L.under30, text: 'Up to 7 years (at exactly 20 years the 5-year and 7-year ranges overlap)' };
  if (lengthYears === 30) return { years: L.atLeast30, text: 'Up to 10 years (at exactly 30 years the 7-year and 10-year ranges overlap)' };
  if (lengthYears < 20) return { years: L.under20, text: 'Up to 5 years' };
  if (lengthYears < 30) return { years: L.under30, text: 'Up to 7 years' };
  return { years: L.atLeast30, text: 'Up to 10 years' };
}

/** Massachusetts general term alimony length limit in months, ch. 208 s. 49(b); null past 20 years (indefinite allowed). */
export function maMaxMonths(marriageMonths: number): number | null {
  const band = MA_ALIMONY.value.durationBands.find((b) => marriageMonths <= b.upToMonths);
  return band ? marriageMonths * band.pct : null;
}

/** Florida durational alimony length cap share, 61.08(8)(b). */
export function flTermShare(lengthYears: number): number {
  const F = FL_ALIMONY.value;
  if (lengthYears >= F.longFromYears) return F.longPct;
  if (lengthYears >= F.moderateFromYears) return F.moderatePct;
  return F.shortPct;
}

export function alimony(i: AlimonyInput): AlimonyResult | { error: string; field: string } {
  if (i.lowerGross > i.higherGross) return { error: 'The lower earner’s gross income is above the higher earner’s. Swap them.', field: 'lowerGross' };
  // Only Illinois and Florida use net income, so only they check it.
  if (i.state === 'IL' || i.state === 'FL') {
    if (i.higherNet > i.higherGross) return { error: 'Net income can’t be more than gross income.', field: 'higherNet' };
    if (i.lowerNet > i.lowerGross) return { error: 'Net income can’t be more than gross income.', field: 'lowerNet' };
  }
  const totalMonths = i.years * 12 + i.months;
  const lengthYears = totalMonths / 12;
  const name = stateName(i.state);
  const none = (title: string, reason: string, notes: string[] = [], termText?: string): AlimonyResult => ({
    kind: 'none',
    title,
    reason,
    link: alLink(i.state),
    notes,
    termText,
  });

  switch (i.state) {
    case 'IL': {
      const G = IL_GUIDELINES.value;
      if (i.higherGross + i.lowerGross >= G.combinedGrossBelow) {
        return none('Court sets it from factors', 'Combined gross income is $500,000 or more, so the Illinois guidelines don’t apply. The court sets maintenance from the factors in 750 ILCS 5/504(a).');
      }
      if (i.priorSupport) {
        return none('Court sets it from factors', 'The payer already owes support from a prior relationship, so the Illinois guidelines don’t apply. The court uses the 504(a) factors.');
      }
      const annual = ilAmount(i.higherNet, i.lowerNet);
      const factor = ilDurationFactor(lengthYears);
      const termMonths = factor === null ? null : totalMonths * factor;
      return {
        kind: 'formula',
        monthly: annual / 12,
        termMonths,
        termText:
          termMonths === null
            ? `Equal to the marriage (${totalMonths} months) or indefinite, court’s choice`
            : `${fmtTerm(termMonths)}, length × ${factor!.toFixed(2)}`,
        method: '33⅓% of payer net minus 25% of recipient net, capped at 40% of combined net',
        notes: [
          'The court first decides whether maintenance is appropriate at all. Only then does the guideline apply.',
          'Marriage length runs to the date the divorce was filed. Temporary maintenance already paid may count toward the term.',
          'If guideline maintenance plus child support would top 50% of the payer’s net income, the court may go off-guideline.',
        ],
      };
    }
    case 'CO': {
      const G = CO_GUIDELINES.value;
      if (totalMonths < G.minMonths) {
        return none('No advisory guideline', 'Colorado’s advisory guideline starts at 3 years of marriage. The court can still award maintenance in a shorter marriage when the property split isn’t enough (C.R.S. 14-10-114(3)(h)).');
      }
      const term = coTerm(totalMonths);
      const termText = term === null ? 'At least 120 months (the 20-year term) or indefinite, court’s choice' : `${term} months`;
      if (i.higherGross + i.lowerGross > G.combinedAnnualMax) {
        return none(
          'Amount set from factors',
          'Combined income is over $240,000, so Colorado’s amount formula doesn’t apply. The court sets the amount from the 14-10-114(3)(c) factors and may still use the advisory term.',
          [],
          termText,
        );
      }
      return {
        kind: 'formula',
        monthly: coAmount(i.higherGross / 12, i.lowerGross / 12),
        termMonths: term,
        termText,
        method: '40% of combined income minus the lower income, reduced for a non-deductible order',
        notes: [
          'Colorado’s guideline is advisory. It creates no presumption, and the court has full discretion (14-10-114(3)(e)).',
          'Uses each spouse’s adjusted gross income and assumes a new order that isn’t federally deductible, the rule for divorces after 2018 (IRS Topic 452).',
          'Marriage length is counted in whole months to the decree.',
        ],
      };
    }
    case 'TX': {
      const T = TX_MAINTENANCE.value;
      const cap = Math.min(T.maxMonthly, (T.maxShareOfGross * i.higherGross) / 12);
      const d = txMaxYears(lengthYears);
      return {
        kind: 'cap',
        monthly: cap,
        termMonths: d.years === null ? null : d.years * 12,
        termText: d.text,
        method: 'Lesser of $5,000 or 20% of the payer’s average monthly gross income',
        notes: [
          'This is the ceiling, not an award. Texas allows maintenance only if the spouse asking lacks enough property for minimum reasonable needs and meets a 8.051 ground: 10+ years married and unable to earn enough, a disability, care of a disabled child, or a family-violence conviction.',
          'The court must keep it to the shortest reasonable period that lets the spouse become self-supporting (8.054(a)(2)).',
        ],
      };
    }
    case 'MA': {
      const M = MA_ALIMONY.value;
      const diff = Math.max(0, i.higherGross - i.lowerGross);
      const max = maMaxMonths(totalMonths);
      return {
        kind: 'cap',
        monthly: (diff * M.shareHigh) / 12,
        monthlyLow: (diff * M.shareLow) / 12,
        termMonths: max,
        termText: max === null ? 'No fixed limit: over 20 years married, the court may order indefinite alimony' : fmtTerm(max),
        method: '30% to 35% of the gross income difference, or the recipient’s need if less',
        notes: [
          'General term alimony. The court can deviate from amount and length limits with written findings (ch. 208, s. 53(e)).',
          'Income the court already used to set child support is left out of the alimony math (s. 53(c)).',
          'General term alimony ends when the payer reaches full retirement age unless the court finds good cause (s. 49(f)).',
        ],
      };
    }
    case 'FL': {
      const F = FL_ALIMONY.value;
      if (lengthYears < F.minYears) {
        return none('No durational alimony', 'Florida bars durational alimony after a marriage under 3 years. Bridge-the-gap (up to 2 years) or rehabilitative alimony (up to 5 years) can still apply (Fla. Stat. 61.08).');
      }
      const share = flTermShare(lengthYears);
      const max = totalMonths * share;
      return {
        kind: 'cap',
        monthly: (F.netShare * Math.max(0, i.higherNet - i.lowerNet)) / 12,
        termMonths: max,
        termText: `${fmtTerm(max)}, ${Math.round(share * 100)}% of the marriage`,
        method: '35% of the difference in net incomes, or reasonable need if less',
        notes: [
          'Durational alimony. The court first finds actual need and ability to pay (61.08(2)).',
          'Marriage length runs from the wedding to the filing date. Exceptional circumstances can extend the term on clear and convincing evidence.',
        ],
      };
    }
    case 'NY':
      return none(
        'Use the court worksheet',
        'New York has a statutory formula (DRL 236(B)(6)), but its payer income cap resets every two years and we couldn’t confirm the March 2026 figure from an official source. Use the court’s Maintenance Guidelines Worksheet.',
      );
    default:
      return none(
        'Court weighs factors',
        `${name} has no alimony formula in its statute. The judge weighs factors like marriage length, each spouse’s income and earning ability, and need. See ${alLink(i.state).label}.`,
      );
  }
}
