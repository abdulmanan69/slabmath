/**
 * State income tax on wages (2026 rules in lib/data/tax-2026-states.ts).
 * Pure functions, no DOM, no Date. Figures come from lib/data/tax-2026-*.ts (tax year 2026).
 */
import { STATE_RULES_2026, type StateRule } from '../data/tax-2026-states';
import { pos } from './tax-core';

/* ------------------------------------------------------------------ */
/* State income tax                                                    */
/* ------------------------------------------------------------------ */

export type StateTax =
  | { kind: 'none'; tax: 0 }
  | { kind: 'flat'; tax: number; rule: Extract<StateRule, { kind: 'flat' }> }
  | { kind: 'user'; tax: number; ratePct: number };

export function stateRule(state: string): StateRule | null {
  return STATE_RULES_2026[state]?.value ?? null;
}

/** State tax on a year of state wages. Unmodeled states use the user's effective rate. */
export function stateIncomeTax(state: string, wages: number, userRatePct: number): StateTax {
  const w = pos(wages);
  const rule = stateRule(state);
  if (!rule) return { kind: 'user', tax: (w * userRatePct) / 100, ratePct: userRatePct };
  if (rule.kind === 'none') return { kind: 'none', tax: 0 };
  let tax: number;
  if (rule.zeroUpTo !== undefined) {
    tax = w <= rule.zeroUpTo ? 0 : (rule.baseAtZero ?? 0) + rule.rate * (w - rule.zeroUpTo);
  } else {
    tax = rule.rate * w;
  }
  if (rule.surtax) tax += rule.surtax.rate * pos(w - rule.surtax.over);
  return { kind: 'flat', tax, rule };
}
