/**
 * Concrete slab math. Pure functions, no DOM, no React.
 * Every quantity a person orders is rounded UP, never down.
 * See /DECISIONS.md for the judgment calls behind these numbers.
 */

export type Shape = 'rectangle' | 'circle' | 'footing';
export type BagSize = 80 | 60 | 50;
export type RebarSpacing = 0 | 12 | 18 | 24;
export type WastePct = 0 | 5 | 10 | 15;
export type Route = 'bags' | 'ready-mix';

/** Cubic feet of mixed concrete per bag (manufacturer-published yields). */
export const BAG_YIELD_CU_FT: Record<BagSize, number> = {
  80: 0.6,
  60: 0.45,
  50: 0.375,
};

export const CU_FT_PER_CU_YD = 27;
export const CONCRETE_LB_PER_CU_FT = 150;
export const REBAR_STICK_FT = 10;
/** Spec: 4 in of compacted gravel, written as 0.333 ft. */
export const SUBBASE_DEPTH_FT = 0.333;
export const MAX_CU_YD = 5000;
/** Order increments for ready-mix and gravel. */
export const YARD_STEP = 0.25;
/** Under this many yards, bags win. */
export const BAG_ROUTE_MAX_YD = 1;
/** Over this many yards, ready-mix is the clear call. Between 1 and 2, expect a short-load fee. */
export const SHORT_LOAD_MAX_YD = 2;
/** Extra bags to keep on hand when ordering ready-mix (low corners, touch-ups). */
export const SPARE_BAGS = 2;

/** Guards float noise like 2.0000000000000004 so it doesn't round up a whole unit. */
const EPSILON = 1e-9;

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

export function toFeet(feet: number, inches = 0): number {
  return feet + inches / 12;
}

export function rectangleArea(lengthFt: number, widthFt: number): number {
  return lengthFt * widthFt;
}

export function circleArea(diameterFt: number): number {
  return Math.PI * (diameterFt / 2) ** 2;
}

/** Footing/trench: length in feet, trench width in inches. */
export function footingArea(lengthFt: number, widthIn: number): number {
  return lengthFt * (widthIn / 12);
}

export function volumeCuFt(areaSqFt: number, thicknessIn: number): number {
  return areaSqFt * (thicknessIn / 12);
}

export function applyWaste(cuFt: number, wastePct: number): number {
  return cuFt * (1 + wastePct / 100);
}

export function cuFtToCuYd(cuFt: number): number {
  return cuFt / CU_FT_PER_CU_YD;
}

export function bagsNeeded(cuFt: number, bagSize: BagSize): number {
  return ceilSafe(cuFt / BAG_YIELD_CU_FT[bagSize]);
}

export function bagsPerYard(bagSize: BagSize): number {
  return ceilSafe(CU_FT_PER_CU_YD / BAG_YIELD_CU_FT[bagSize]);
}

export function weightLb(cuFt: number): number {
  return ceilSafe(cuFt * CONCRETE_LB_PER_CU_FT);
}

/**
 * Rectangle grid: bars running the width, spaced along the length, plus
 * bars running the length, spaced along the width.
 */
export function rebarRectangleFt(lengthFt: number, widthFt: number, spacingIn: RebarSpacing): number {
  if (spacingIn === 0) return 0;
  const s = spacingIn / 12;
  const barsAcrossLength = ceilSafe(lengthFt / s) + 1; // each one is widthFt long
  const barsAcrossWidth = ceilSafe(widthFt / s) + 1; // each one is lengthFt long
  return barsAcrossLength * widthFt + barsAcrossWidth * lengthFt;
}

/**
 * Circle grid: the same square grid clipped to the circle. Each bar is a chord.
 * Sums chords in one direction and doubles it for the cross direction.
 * (Deviation from spec, see DECISIONS.md: circumference + 2 x diameter
 * ignores spacing and under-orders on anything bigger than a small pad.)
 */
export function rebarCircleFt(diameterFt: number, spacingIn: RebarSpacing): number {
  if (spacingIn === 0) return 0;
  const r = diameterFt / 2;
  const s = spacingIn / 12;
  let oneDirection = 0;
  // Bars centered on the middle line, then every `s` feet out to the edge.
  for (let k = 0; k * s < r - EPSILON; k++) {
    const x = k * s;
    const chord = 2 * Math.sqrt(r * r - x * x);
    oneDirection += k === 0 ? chord : chord * 2;
  }
  return oneDirection * 2;
}

/** Footings get continuous bars along the length, not a grid. */
export function rebarFootingFt(lengthFt: number, bars: number): number {
  return Math.max(0, bars) * lengthFt;
}

export function rebarSticks(linearFt: number): number {
  return ceilSafe(linearFt / REBAR_STICK_FT);
}

/** Cubic yards of 4 in compacted gravel under the slab, exact (unrounded). */
export function subBaseCuYd(areaSqFt: number): number {
  return (areaSqFt * SUBBASE_DEPTH_FT) / CU_FT_PER_CU_YD;
}

export function pickRoute(cubicYardsExact: number): { route: Route; note: 'small-pour' | 'short-load' | 'full-load' } {
  if (cubicYardsExact < BAG_ROUTE_MAX_YD) return { route: 'bags', note: 'small-pour' };
  if (cubicYardsExact <= SHORT_LOAD_MAX_YD) return { route: 'ready-mix', note: 'short-load' };
  return { route: 'ready-mix', note: 'full-load' };
}

/* ------------------------------------------------------------------ */
/* Full calculation with validation                                    */
/* ------------------------------------------------------------------ */

export interface SlabInput {
  shape: Shape;
  /** Rectangle */
  lengthFt?: number;
  lengthIn?: number;
  widthFt?: number;
  widthIn?: number;
  /** Circle */
  diameterFt?: number;
  diameterIn?: number;
  /** Footing */
  footingLengthFt?: number;
  trenchWidthIn?: number;
  depthIn?: number;
  /** Rectangle + circle (footing uses depthIn) */
  thicknessIn?: number;
  wastePct: number;
  bagSize: BagSize;
  readyMixPricePerYd: number;
  bagPrice: number;
  rebarSpacingIn: RebarSpacing;
  /** Continuous bars in a footing. Default 2. */
  footingBars?: number;
}

export type FieldKey =
  | 'length'
  | 'width'
  | 'diameter'
  | 'footingLength'
  | 'trenchWidth'
  | 'depth'
  | 'thickness'
  | 'waste'
  | 'readyMixPrice'
  | 'bagPrice'
  | 'volume';

export type FieldErrors = Partial<Record<FieldKey, string>>;

export interface SlabResult {
  shape: Shape;
  areaSqFt: number;
  thicknessIn: number;
  volumeCuFt: number;
  volumeWithWasteCuFt: number;
  wastePct: number;
  cubicYardsExact: number;
  cubicYardsOrder: number;
  bagSize: BagSize;
  bags: number;
  weightLb: number;
  rebarLinearFt: number;
  rebarSticks: number;
  subBaseCuYdExact: number;
  subBaseCuYdOrder: number;
  bagCost: number;
  readyMixCost: number;
  route: Route;
  routeNote: 'small-pour' | 'short-load' | 'full-load';
  spareBags: number;
}

export type CalcOutcome = { ok: true; result: SlabResult } | { ok: false; errors: FieldErrors };

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Feet + inches pair: neither part negative, total above zero. */
function checkPair(ft: number | undefined, inch: number | undefined, label: string): string | null {
  const f = ft ?? 0;
  const i = inch ?? 0;
  if (!isNum(f) || !isNum(i)) return `Enter ${label} as a number.`;
  if (f < 0 || i < 0) return `${capitalize(label)} can't be negative.`;
  if (toFeet(f, i) <= 0) return `Enter a ${label} greater than 0.`;
  return null;
}

function checkPositive(n: number | undefined, label: string): string | null {
  if (!isNum(n)) return `Enter ${label} as a number.`;
  if (n <= 0) return `Enter a ${label} greater than 0.`;
  return null;
}

function checkPrice(n: number, label: string): string | null {
  if (!isNum(n)) return `Enter a ${label}.`;
  if (n < 0) return `${capitalize(label)} can't be negative.`;
  return null;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function calculateSlab(input: SlabInput): CalcOutcome {
  const errors: FieldErrors = {};
  let areaSqFt = 0;
  let thicknessIn = 0;
  let rebarLinearFt = 0;

  if (input.shape === 'rectangle') {
    const eL = checkPair(input.lengthFt, input.lengthIn, 'length');
    const eW = checkPair(input.widthFt, input.widthIn, 'width');
    if (eL) errors.length = eL;
    if (eW) errors.width = eW;
    const eT = checkPositive(input.thicknessIn, 'thickness');
    if (eT) errors.thickness = eT;
    if (!eL && !eW) {
      const L = toFeet(input.lengthFt ?? 0, input.lengthIn ?? 0);
      const W = toFeet(input.widthFt ?? 0, input.widthIn ?? 0);
      areaSqFt = rectangleArea(L, W);
      rebarLinearFt = rebarRectangleFt(L, W, input.rebarSpacingIn);
    }
    thicknessIn = input.thicknessIn ?? 0;
  } else if (input.shape === 'circle') {
    const eD = checkPair(input.diameterFt, input.diameterIn, 'diameter');
    if (eD) errors.diameter = eD;
    const eT = checkPositive(input.thicknessIn, 'thickness');
    if (eT) errors.thickness = eT;
    if (!eD) {
      const D = toFeet(input.diameterFt ?? 0, input.diameterIn ?? 0);
      areaSqFt = circleArea(D);
      rebarLinearFt = rebarCircleFt(D, input.rebarSpacingIn);
    }
    thicknessIn = input.thicknessIn ?? 0;
  } else {
    const eL = checkPositive(input.footingLengthFt, 'length');
    const eW = checkPositive(input.trenchWidthIn, 'trench width');
    const eD = checkPositive(input.depthIn, 'depth');
    if (eL) errors.footingLength = eL;
    if (eW) errors.trenchWidth = eW;
    if (eD) errors.depth = eD;
    if (!eL && !eW) {
      areaSqFt = footingArea(input.footingLengthFt!, input.trenchWidthIn!);
      rebarLinearFt = rebarFootingFt(input.footingLengthFt!, input.footingBars ?? 2);
    }
    thicknessIn = input.depthIn ?? 0;
  }

  if (!isNum(input.wastePct) || input.wastePct < 0) errors.waste = 'Pick a waste factor.';
  const eRm = checkPrice(input.readyMixPricePerYd, 'ready-mix price');
  const eBp = checkPrice(input.bagPrice, 'bag price');
  if (eRm) errors.readyMixPrice = eRm;
  if (eBp) errors.bagPrice = eBp;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const volume = volumeCuFt(areaSqFt, thicknessIn);
  const withWaste = applyWaste(volume, input.wastePct);
  const cubicYardsExact = cuFtToCuYd(withWaste);

  if (cubicYardsExact > MAX_CU_YD) {
    return {
      ok: false,
      errors: {
        volume: `That's over ${MAX_CU_YD.toLocaleString('en-US')} cubic yards. Split it into separate pours and run each one.`,
      },
    };
  }

  const cubicYardsOrder = ceilTo(cubicYardsExact, YARD_STEP);
  const bags = bagsNeeded(withWaste, input.bagSize);
  const subExact = subBaseCuYd(areaSqFt);
  const { route, note } = pickRoute(cubicYardsExact);

  return {
    ok: true,
    result: {
      shape: input.shape,
      areaSqFt,
      thicknessIn,
      volumeCuFt: volume,
      volumeWithWasteCuFt: withWaste,
      wastePct: input.wastePct,
      cubicYardsExact,
      cubicYardsOrder,
      bagSize: input.bagSize,
      bags,
      weightLb: weightLb(withWaste),
      rebarLinearFt,
      rebarSticks: rebarSticks(rebarLinearFt),
      subBaseCuYdExact: subExact,
      subBaseCuYdOrder: ceilTo(subExact, YARD_STEP),
      bagCost: roundCents(bags * input.bagPrice),
      readyMixCost: roundCents(cubicYardsOrder * input.readyMixPricePerYd),
      route,
      routeNote: note,
      spareBags: route === 'ready-mix' ? SPARE_BAGS : 0,
    },
  };
}

/** Money rounds to the cent. Costs are estimates, not orders, so standard rounding. */
function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------ */
/* Input parsing helpers shared by the UI                              */
/* ------------------------------------------------------------------ */

/** "1,250.5" -> 1250.5, "" -> fallback, "abc" -> NaN */
export function parseNumber(raw: string, emptyAs: number = Number.NaN): number {
  const s = raw.replace(/,/g, '').trim();
  if (s === '') return emptyAs;
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return Number.NaN;
  return Number(s);
}
