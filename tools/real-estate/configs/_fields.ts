/**
 * Shared field builders and formatters for the real-estate configs.
 * Not a tool config itself (no default export, no matching slug).
 */
import { fmt, fmtMoney0, fmtPct } from '@/lib/format';
import type { NumberField, SelectField } from '../../types';

export const n = (v: unknown) => Number(v);

export const money = (id: string, label: string, d: string, hint?: string, rule: NumberField['rule'] = 'nonneg'): NumberField => ({
  kind: 'number',
  id,
  label,
  prefix: '$',
  default: d,
  rule,
  ...(hint ? { hint } : {}),
});

export const pct = (id: string, label: string, d: string, hint?: string, max = 100, rule: NumberField['rule'] = 'nonneg'): NumberField => ({
  kind: 'number',
  id,
  label,
  unit: '%',
  unitSpoken: 'percent',
  default: d,
  rule,
  max,
  ...(hint ? { hint } : {}),
});

export const rateField = (d = '7', label = 'Interest rate'): NumberField => pct('rate', label, d, undefined, 30);

export const termField = (d = '30', label = 'Loan term'): SelectField => ({
  kind: 'select',
  id: 'term',
  label,
  default: d,
  options: [
    { value: '10', label: '10 years' },
    { value: '15', label: '15 years' },
    { value: '20', label: '20 years' },
    { value: '25', label: '25 years' },
    { value: '30', label: '30 years' },
    { value: '40', label: '40 years' },
  ],
});

/** Percent that may be infinite (cash-on-cash with no cash left in). */
export function fmtReturn(p: number): string {
  if (p === Number.POSITIVE_INFINITY) return 'Infinite';
  if (p === Number.NEGATIVE_INFINITY) return 'Negative';
  return fmtPct(p);
}

export function fmtDscr(d: number): string {
  if (!Number.isFinite(d)) return 'No loan';
  return fmt(d, 2);
}

/** Signed whole dollars per month: "$247/mo" or "-$321/mo". */
export const perMo = (x: number) => `${fmtMoney0(x)}/mo`;
export const perYr = (x: number) => `${fmtMoney0(x)}/yr`;
