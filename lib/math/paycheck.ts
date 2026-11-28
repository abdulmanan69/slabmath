/**
 * Take-home pay for the paycheck calculator.
 * Pure functions, no DOM, no Date. Figures come from lib/data/tax-2026-*.ts (tax year 2026).
 */
import { ADDITIONAL_MEDICARE_2026, SOCIAL_SECURITY_2026, type FilingStatus } from '../data/tax-2026-federal';
import { r2, pos, standardDeduction, incomeTax, marginalRate, employeeFica } from './tax-core';
import { stateIncomeTax } from './tax-state';

/* ------------------------------------------------------------------ */
/* Paycheck                                                            */
/* ------------------------------------------------------------------ */

export interface PaycheckInput {
  grossPerPeriod: number;
  periods: number;
  status: FilingStatus;
  /** Traditional 401(k)/403(b): cuts income tax, not FICA. */
  retirementPerPeriod: number;
  /** Section 125 health, dental, FSA, HSA through payroll: cuts income tax and FICA. */
  section125PerPeriod: number;
  state: string;
  otherStateRatePct: number;
}

export function paycheck(i: PaycheckInput) {
  const p = i.periods;
  const gross = i.grossPerPeriod * p;
  const retirement = i.retirementPerPeriod * p;
  const s125 = i.section125PerPeriod * p;
  const ficaWages = gross - s125;
  const fica = employeeFica(ficaWages);
  const federalWages = gross - retirement - s125;
  const std = standardDeduction(i.status);
  const federalTaxable = pos(federalWages - std);
  const federal = incomeTax(federalTaxable, i.status);
  const state = stateIncomeTax(i.state, federalWages, i.otherStateRatePct);
  const totalTax = federal + fica.total + state.tax;
  const takeHome = gross - retirement - s125 - totalTax;
  const per = (n: number) => r2(n / p);
  return {
    annual: { gross, retirement, s125, federal, ss: fica.ss, medicare: fica.medicare, addl: fica.addl, state: state.tax, takeHome, federalTaxable },
    perPeriod: {
      gross: r2(i.grossPerPeriod),
      retirement: r2(i.retirementPerPeriod),
      s125: r2(i.section125PerPeriod),
      federal: per(federal),
      ss: per(fica.ss),
      medicare: per(fica.medicare + fica.addl),
      state: per(state.tax),
      takeHome: per(takeHome),
    },
    state,
    marginal: marginalRate(federalTaxable, i.status),
    effectiveFederalPct: gross > 0 ? (federal / gross) * 100 : 0,
    totalTaxPct: gross > 0 ? (totalTax / gross) * 100 : 0,
    hitsWageBase: ficaWages > SOCIAL_SECURITY_2026.value.wageBase,
    hitsAddlMedicare: ficaWages > ADDITIONAL_MEDICARE_2026.value.withholdingThreshold,
  };
}
