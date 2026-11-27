/**
 * Every government figure (tax rate, contribution limit, threshold, state rule,
 * published average) is wrapped in Sourced so it can't ship without its year,
 * its primary source and the date someone checked it. lib/data/sourced.test.ts
 * walks every module in lib/data and fails the build on a missing field, and on
 * mixed years inside one module (one module = one rule year).
 */
export interface Sourced<T> {
  value: T;
  /** Tax or rule year the value applies to (or the data vintage for statistics). */
  year: number;
  /** Human-readable source name, e.g. "IRS Rev. Proc. 2025-19". */
  source: string;
  /** Primary source URL. https only. */
  sourceUrl: string;
  /** ISO date this value was last checked against the source. */
  reviewedOn: string;
  note?: string;
}

/** Identity helper that gives type inference and marks the value as sourced. */
export function sourced<T>(s: Sourced<T>): Sourced<T> {
  return s;
}
