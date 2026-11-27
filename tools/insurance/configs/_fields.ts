/** Field builders shared by the insurance configs. Not a tool config itself. */
import { fmtMoney0 } from '@/lib/format';
import { HSA_CATCH_UP_2026, HSA_LIMIT_2026 } from '@/lib/data/insurance-2026-hsa';
import { FEDERAL_RATES_2026, FICA_2026 } from '@/lib/data/insurance-2026-tax';
import type { NumberField, SelectField } from '../../types';

export const n = (v: unknown) => Number(v);

export const coverageField = (hint?: string): SelectField => ({
  kind: 'select',
  id: 'coverage',
  label: 'HDHP coverage',
  default: 'self',
  options: [
    { value: 'self', label: `Self-only (2026 HSA limit ${fmtMoney0(HSA_LIMIT_2026.value.self)})` },
    { value: 'family', label: `Family (2026 HSA limit ${fmtMoney0(HSA_LIMIT_2026.value.family)})` },
  ],
  hint,
});

export const age55Field: SelectField = {
  kind: 'select',
  id: 'age55',
  label: 'Age 55 or older by Dec 31, 2026?',
  default: 'no',
  options: [
    { value: 'no', label: 'No' },
    { value: 'yes', label: `Yes (adds the ${fmtMoney0(HSA_CATCH_UP_2026.value)} catch-up)` },
  ],
};

export const federalRateField: SelectField = {
  kind: 'select',
  id: 'federal',
  label: 'Federal tax bracket (2026)',
  default: '22',
  options: [
    { value: '0', label: '0% (no federal income tax owed)' },
    ...FEDERAL_RATES_2026.value.map((r) => ({ value: String(r), label: `${r}%` })),
  ],
  hint: 'Your top bracket: the rate on your last dollar of taxable income.',
};

export const stateRateField: NumberField = {
  kind: 'number',
  id: 'state',
  label: 'State income tax rate',
  unit: '%',
  unitSpoken: 'percent',
  default: '5',
  rule: 'nonneg',
  max: 15,
  optionalAs: 0,
  hint: 'Your state’s top marginal rate on your pay. Enter 0 if your state has no income tax.',
};

const fica = FICA_2026.value;
export const FICA_FULL = Math.round((fica.socialSecurityPct + fica.medicarePct) * 100) / 100;

export const ficaField: SelectField = {
  kind: 'select',
  id: 'fica',
  label: 'FICA on your pay',
  default: String(FICA_FULL),
  options: [
    { value: String(FICA_FULL), label: `${FICA_FULL}% (2026 pay under ${fmtMoney0(fica.wageBase)})` },
    { value: String(fica.medicarePct), label: `${fica.medicarePct}% (2026 pay over ${fmtMoney0(fica.wageBase)})` },
  ],
  hint: 'Payroll deductions for an FSA, or an HSA through payroll, also skip FICA.',
};

export const money = (id: string, label: string, def: string, extra: Partial<NumberField> = {}): NumberField => ({
  kind: 'number',
  id,
  label,
  prefix: '$',
  default: def,
  rule: 'nonneg',
  max: 100000000,
  ...extra,
});

export const pct = (id: string, label: string, def: string, extra: Partial<NumberField> = {}): NumberField => ({
  kind: 'number',
  id,
  label,
  unit: '%',
  unitSpoken: 'percent',
  default: def,
  rule: 'nonneg',
  max: 100,
  ...extra,
});
