/**
 * Number helpers shared by every calculator. Kept apart from lib/concrete.ts so
 * importing them doesn't pull the slab math into every page's bundle.
 */

/** Guards float noise like 2.0000000000000004 so it doesn't round up a whole unit. */
export const EPSILON = 1e-9;

/** Math.ceil that ignores float noise just above a whole number. */
export function ceilSafe(value: number): number {
  // `|| 0` turns Math.ceil(-1e-9) === -0 into a plain 0.
  return Math.ceil(value - EPSILON) || 0;
}

/** Round up to the next multiple of `step`. ceilTo(1.30, 0.25) === 1.5 */
export function ceilTo(value: number, step: number): number {
  const n = ceilSafe(value / step);
  // Strip float tails: 6 * 0.25 must print as 1.5, not 1.5000000000000002.
  return Number((n * step).toFixed(6));
}

/** "1,250.5" -> 1250.5, "" -> fallback, "abc" -> NaN */
export function parseNumber(raw: string, emptyAs: number = Number.NaN): number {
  const s = raw.replace(/,/g, '').trim();
  if (s === '') return emptyAs;
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return Number.NaN;
  return Number(s);
}
