/** en-US formatting, identical on server and client so hydration matches. */

const cache = new Map<string, Intl.NumberFormat>();

function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: max });
    cache.set(key, f);
  }
  return f;
}

export const fmt = (n: number, decimals = 0) => nf(decimals, decimals).format(n);
export const fmtUpTo = (n: number, maxDecimals = 2) => nf(0, maxDecimals).format(n);

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const fmtMoney = (n: number) => money.format(n);

const money0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
/** Whole dollars: $1,250 */
export const fmtMoney0 = (n: number) => money0.format(n);

/** Percent from a percent number: fmtPct(7.25) -> "7.25%" */
export const fmtPct = (n: number, maxDecimals = 2) => `${nf(0, maxDecimals).format(n)}%`;

/** Months as "3 yr 4 mo" */
export function fmtMonths(months: number): string {
  const m = Math.max(0, Math.round(months));
  const y = Math.floor(m / 12);
  const r = m % 12;
  if (y === 0) return `${r} mo`;
  if (r === 0) return `${y} yr`;
  return `${y} yr ${r} mo`;
}

/** Cubic yards always show two decimals: 1.50, not 1.5. */
export const fmtYd = (n: number) => fmt(n, 2);

/** 10.5 -> 10 ft 6 in, 10 -> 10 ft */
export function fmtFeetInches(feet: number): string {
  const whole = Math.floor(feet + 1e-9);
  const inches = Math.round((feet - whole) * 12 * 100) / 100;
  if (inches === 0) return `${fmt(whole)} ft`;
  if (whole === 0) return `${fmtUpTo(inches)} in`;
  return `${fmt(whole)} ft ${fmtUpTo(inches)} in`;
}
