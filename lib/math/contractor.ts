/**
 * 1099 contractor vs W-2 employee comparison.
 * Pure functions, no DOM, no Date. Figures come from lib/data/tax-2026-*.ts (tax year 2026).
 */
import { ADDITIONAL_MEDICARE_2026, MEDICARE_2026, QBI_2026, SOCIAL_SECURITY_2026, type FilingStatus } from '../data/tax-2026-federal';
import { pos, standardDeduction, incomeTax, employeeFica, selfEmploymentTax } from './tax-core';

/* ------------------------------------------------------------------ */
/* 1099 vs W-2                                                         */
/* ------------------------------------------------------------------ */

/** W-2 take-home after employee FICA and federal income tax (standard deduction). */
export function w2AfterTax(salary: number, s: FilingStatus) {
  const fica = employeeFica(salary);
  const taxable = pos(salary - standardDeduction(s));
  const tax = incomeTax(taxable, s);
  // Liability-based Additional Medicare, so both sides use the same threshold.
  const addl = ADDITIONAL_MEDICARE_2026.value.rate * pos(salary - ADDITIONAL_MEDICARE_2026.value.threshold[s]);
  const ficaTotal = fica.ss + fica.medicare + addl;
  return { fica: ficaTotal, incomeTax: tax, afterTax: salary - ficaTotal - tax };
}

/** Contractor after-tax income: SE tax, half-SE deduction, optional QBI under the 2026 threshold. */
export function contractorAfterTax(revenue: number, expenses: number, s: FilingStatus, useQbi: boolean) {
  const profit = revenue - expenses;
  const se = selfEmploymentTax(pos(profit), s);
  const agi = profit - se.halfDeduction;
  const beforeQbi = pos(agi - standardDeduction(s));
  let qbi = 0;
  let qbiCapped = false;
  if (useQbi && profit > 0) {
    if (beforeQbi <= QBI_2026.value.threshold[s]) {
      qbi = Math.min(QBI_2026.value.rate * pos(profit - se.halfDeduction), QBI_2026.value.rate * beforeQbi);
    } else {
      qbiCapped = true;
    }
  }
  const taxable = pos(beforeQbi - qbi);
  const tax = incomeTax(taxable, s);
  return { profit, se, qbi, qbiCapped, incomeTax: tax, afterTax: profit - se.total - tax };
}

export interface ContractorInput {
  salary: number;
  benefits: number;
  ptoDays: number;
  hoursPerWeek: number;
  expenses: number;
  status: FilingStatus;
  useQbi: boolean;
}

/** 1099 revenue and hourly rate that leave the same after-tax money as a W-2 offer plus its benefits. */
export function contractorRateToMatch(i: ContractorInput) {
  const w2 = w2AfterTax(i.salary, i.status);
  const target = w2.afterTax + i.benefits;
  const billableHours = i.hoursPerWeek * 52 - i.ptoDays * (i.hoursPerWeek / 5);
  let lo = i.expenses;
  let hi = i.expenses + target * 3 + 100_000;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (contractorAfterTax(mid, i.expenses, i.status, i.useQbi).afterTax < target) lo = mid;
    else hi = mid;
  }
  const revenue = hi;
  const c = contractorAfterTax(revenue, i.expenses, i.status, i.useQbi);
  const paidHoursW2 = i.hoursPerWeek * 52;
  const w2Hourly = paidHoursW2 > 0 ? i.salary / paidHoursW2 : 0;
  const rate = billableHours > 0 ? revenue / billableHours : 0;
  return {
    w2,
    target,
    revenue,
    contractor: c,
    billableHours,
    rate,
    w2Hourly,
    multiple: w2Hourly > 0 ? rate / w2Hourly : 0,
    ptoValue: (i.salary / 260) * i.ptoDays,
    employerFica: SOCIAL_SECURITY_2026.value.employerRate * Math.min(i.salary, SOCIAL_SECURITY_2026.value.wageBase) + MEDICARE_2026.value.employerRate * i.salary,
  };
}
