/**
 * Federal income tax and payroll taxes, shared by the pay and tax calculators.
 * Pure functions, no DOM, no Date. Figures come from lib/data/tax-2026-*.ts (tax year 2026).
 */
import { ADDITIONAL_MEDICARE_2026, BRACKETS_2026, CAPITAL_GAINS_2026, MEDICARE_2026, NIIT_2026, SELF_EMPLOYMENT_2026, SOCIAL_SECURITY_2026, STANDARD_DEDUCTION_2026, type Bracket, type FilingStatus } from '../data/tax-2026-federal';

export type { FilingStatus };

/** Filing-status options shared by the cluster's configs. */
export const FILING_STATUS_OPTIONS: { value: FilingStatus; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'mfj', label: 'Married filing jointly' },
  { value: 'hoh', label: 'Head of household' },
  { value: 'mfs', label: 'Married filing separately' },
];

export const isFilingStatus = (v: unknown): v is FilingStatus => v === 'single' || v === 'mfj' || v === 'hoh' || v === 'mfs';

export const r2 = (n: number) => Math.round(n * 100) / 100;
export const pos = (n: number) => Math.max(0, n);

/* ------------------------------------------------------------------ */
/* Federal income tax                                                  */
/* ------------------------------------------------------------------ */

export function taxFromBrackets(taxable: number, brackets: Bracket[]): number {
  let tax = 0;
  let floor = 0;
  for (const b of brackets) {
    if (taxable <= floor) break;
    tax += (Math.min(taxable, b.upTo) - floor) * b.rate;
    floor = b.upTo;
  }
  return tax;
}

export const standardDeduction = (s: FilingStatus) => STANDARD_DEDUCTION_2026.value[s];

/** 2026 ordinary federal income tax on taxable income. */
export function incomeTax(taxable: number, s: FilingStatus): number {
  return taxFromBrackets(pos(taxable), BRACKETS_2026.value[s]);
}

/** Bracket rate that the next dollar of taxable income falls in. */
export function marginalRate(taxable: number, s: FilingStatus): number {
  const t = pos(taxable);
  for (const b of BRACKETS_2026.value[s]) if (t < b.upTo) return b.rate;
  return BRACKETS_2026.value[s][BRACKETS_2026.value[s].length - 1].rate;
}

/** Tax on long-term gains stacked on top of ordinary taxable income at 0/15/20%. */
export function longTermGainsTax(ordinaryTaxable: number, ltGain: number, s: FilingStatus) {
  const { zeroMax, fifteenMax } = CAPITAL_GAINS_2026.value[s];
  const base = pos(ordinaryTaxable);
  const gain = pos(ltGain);
  const at0 = Math.min(gain, pos(zeroMax - base));
  const at15 = Math.min(gain - at0, pos(fifteenMax - Math.max(base, zeroMax)));
  const at20 = gain - at0 - at15;
  return { at0, at15, at20, tax: at15 * 0.15 + at20 * 0.2 };
}

export function niit(magi: number, netInvestmentIncome: number, s: FilingStatus): number {
  return NIIT_2026.value.rate * Math.min(pos(netInvestmentIncome), pos(magi - NIIT_2026.value.threshold[s]));
}

/* ------------------------------------------------------------------ */
/* Payroll taxes                                                       */
/* ------------------------------------------------------------------ */

/** Employee FICA withholding on a year of wages. Additional Medicare uses the $200,000 employer withholding rule. */
export function employeeFica(ficaWages: number) {
  const w = pos(ficaWages);
  const ss = SOCIAL_SECURITY_2026.value.employeeRate * Math.min(w, SOCIAL_SECURITY_2026.value.wageBase);
  const medicare = MEDICARE_2026.value.employeeRate * w;
  const addl = ADDITIONAL_MEDICARE_2026.value.rate * pos(w - ADDITIONAL_MEDICARE_2026.value.withholdingThreshold);
  return { ss, medicare, addl, total: ss + medicare + addl };
}

/** Self-employment tax on net profit (Schedule SE), with Additional Medicare by filing status. */
export function selfEmploymentTax(netProfit: number, s: FilingStatus) {
  const se = SELF_EMPLOYMENT_2026.value;
  const base = netProfit * se.netEarningsFactor;
  if (base < se.minNetEarnings) return { base: pos(base), ss: 0, medicare: 0, addl: 0, total: 0, halfDeduction: 0 };
  const ss = se.ssRate * Math.min(base, SOCIAL_SECURITY_2026.value.wageBase);
  const medicare = se.medicareRate * base;
  const addl = ADDITIONAL_MEDICARE_2026.value.rate * pos(base - ADDITIONAL_MEDICARE_2026.value.threshold[s]);
  // The deduction is half of SE tax; Additional Medicare is not part of it.
  return { base, ss, medicare, addl, total: ss + medicare + addl, halfDeduction: (ss + medicare) / 2 };
}
