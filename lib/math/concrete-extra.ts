/**
 * Math for the extra concrete tools: ready-mix cost per yard, cubic yards of any
 * material, rebar grids with lap splices, and round form tubes (Sonotube-style).
 * Pure functions, no DOM. Anything a person buys or orders rounds UP.
 * Reuses the slab math in lib/concrete.ts wherever it already exists.
 */
import {
  BAG_YIELD_CU_FT,
  bagsNeeded,
  ceilSafe,
  ceilTo,
  circleArea,
  CU_FT_PER_CU_YD,
  rebarRectangleFt,
  rebarSticks,
  REBAR_STICK_FT,
  YARD_STEP,
  type RebarSpacing,
} from '../concrete';

const EPSILON = 1e-9;
const roundCents = (n: number) => Math.round(n * 100) / 100;
const withExtra = (n: number, pct: number) => n * (1 + pct / 100);

/* Ready-mix cost per yard ----------------------------------------- */

/**
 * How a plant bills a short load:
 * - per-yard: fee x every yard ordered
 * - per-short-yard: fee x the yards you are under the minimum
 * - flat: one fee per order
 */
export type ShortLoadMode = 'per-yard' | 'per-short-yard' | 'flat';

export interface ReadyMixCostInput {
  /** Yards needed, waste included. Rounded up to the quarter yard to order. */
  yardsNeeded: number;
  pricePerYd: number;
  /** Orders under this many yards pay the short-load fee. 0 = no short-load fee. */
  shortLoadMinYd: number;
  shortLoadFee: number;
  shortLoadMode: ShortLoadMode;
  /** Flat delivery + fuel charge per truck. */
  truckFee: number;
  truckCapacityYd: number;
  /** Total pump quote, 0 if the chute reaches. */
  pumpFee: number;
  /** For the bagged comparison. */
  bagPrice80: number;
}

export function shortLoadCharge(yardsOrdered: number, minYd: number, fee: number, mode: ShortLoadMode): number {
  if (!(yardsOrdered < minYd - EPSILON)) return 0;
  if (mode === 'flat') return fee;
  if (mode === 'per-yard') return fee * yardsOrdered;
  return fee * (minYd - yardsOrdered);
}

export function readyMixCost(i: ReadyMixCostInput) {
  const yardsOrdered = ceilTo(i.yardsNeeded, YARD_STEP);
  const concrete = roundCents(yardsOrdered * i.pricePerYd);
  const shortLoad = roundCents(shortLoadCharge(yardsOrdered, i.shortLoadMinYd, i.shortLoadFee, i.shortLoadMode));
  const trucks = ceilSafe(yardsOrdered / i.truckCapacityYd);
  const delivery = roundCents(trucks * i.truckFee);
  const pump = roundCents(i.pumpFee);
  const total = roundCents(concrete + shortLoad + delivery + pump);
  // Bags don't come in quarter yards, so compare against the exact need.
  const bags80 = bagsNeeded(i.yardsNeeded * CU_FT_PER_CU_YD, 80);
  const bagCost = roundCents(bags80 * i.bagPrice80);
  return {
    yardsOrdered,
    concrete,
    shortLoad,
    isShortLoad: yardsOrdered < i.shortLoadMinYd - EPSILON,
    trucks,
    delivery,
    pump,
    total,
    perYard: total / yardsOrdered,
    bags80,
    bagCost,
    /** Positive = ready-mix is cheaper than bags. */
    readyMixSaves: roundCents(bagCost - total),
  };
}

/* Cubic yards of any material -------------------------------------- */

export type AreaShape = 'rectangle' | 'circle';

/** Common bag size for bagged mulch and soil. */
export const BAG_2_CU_FT = 2;

export function materialVolume(opts: {
  shape: AreaShape;
  /** Length, or diameter for a circle. */
  lengthFt: number;
  /** Ignored for a circle. */
  widthFt: number;
  depthFt: number;
  extraPct: number;
  tonsPerYd: number;
}) {
  const area = opts.shape === 'circle' ? circleArea(opts.lengthFt) : opts.lengthFt * opts.widthFt;
  const cuFtExact = area * opts.depthFt;
  const cuFt = withExtra(cuFtExact, opts.extraPct);
  const cuYd = cuFt / CU_FT_PER_CU_YD;
  const tons = cuYd * opts.tonsPerYd;
  return {
    area,
    cuFtExact,
    cuFt,
    cuYd,
    cuYdOrder: ceilTo(cuYd, YARD_STEP),
    tons,
    tonsOrder: ceilTo(tons, 0.5),
    bags2: ceilSafe(cuFt / BAG_2_CU_FT),
  };
}

/* Rebar grid with lap splices -------------------------------------- */

/**
 * ASTM A615 nominal sizes. Caltrans Bridge Design Details 13.1 (Sept 2025),
 * Table 13.1.1 "ASTM Standard Reinforcing Bar Data".
 */
export const REBAR_SIZES = {
  '3': { label: '#3', diaIn: 0.375, lbPerFt: 0.376 },
  '4': { label: '#4', diaIn: 0.5, lbPerFt: 0.668 },
  '5': { label: '#5', diaIn: 0.625, lbPerFt: 1.043 },
} as const;
export type RebarSize = keyof typeof REBAR_SIZES;
export type GridSpacing = Exclude<RebarSpacing, 0>;

/** Splices needed to cover one run with sticks of `stickFt`, each joint lapped `lapFt`. */
export function lapsPerRun(runFt: number, stickFt: number, lapFt: number): number {
  if (runFt <= stickFt + EPSILON) return 0;
  return ceilSafe((runFt - stickFt) / (stickFt - lapFt));
}

export type RebarOutcome =
  | { ok: false; error: string }
  | {
      ok: true;
      barsAcrossLength: number;
      barsAcrossWidth: number;
      gridFt: number;
      lapIn: number;
      splices: number;
      lapFtTotal: number;
      totalFt: number;
      sticks: number;
      lbPerFt: number;
      weightLb: number;
      intersections: number;
    };

export function rebarGrid(opts: {
  lengthFt: number;
  widthFt: number;
  spacingIn: GridSpacing;
  size: RebarSize;
  lapDiameters: number;
}): RebarOutcome {
  const bar = REBAR_SIZES[opts.size];
  const lapIn = opts.lapDiameters * bar.diaIn;
  const lapFt = lapIn / 12;
  if (lapFt >= REBAR_STICK_FT - EPSILON) {
    return { ok: false, error: `A ${Math.round(lapIn)} in lap is longer than a ${REBAR_STICK_FT} ft stick. Check the lap length.` };
  }
  const s = opts.spacingIn / 12;
  // Same bar counts rebarRectangleFt uses.
  const barsAcrossLength = ceilSafe(opts.lengthFt / s) + 1; // each runs the width
  const barsAcrossWidth = ceilSafe(opts.widthFt / s) + 1; // each runs the length
  const gridFt = rebarRectangleFt(opts.lengthFt, opts.widthFt, opts.spacingIn);
  const splices =
    barsAcrossLength * lapsPerRun(opts.widthFt, REBAR_STICK_FT, lapFt) +
    barsAcrossWidth * lapsPerRun(opts.lengthFt, REBAR_STICK_FT, lapFt);
  const lapFtTotal = splices * lapFt;
  const totalFt = gridFt + lapFtTotal;
  return {
    ok: true,
    barsAcrossLength,
    barsAcrossWidth,
    gridFt,
    lapIn,
    splices,
    lapFtTotal,
    totalFt,
    sticks: rebarSticks(totalFt),
    lbPerFt: bar.lbPerFt,
    weightLb: totalFt * bar.lbPerFt,
    intersections: barsAcrossLength * barsAcrossWidth,
  };
}

/* Round form tubes ------------------------------------------------- */

export function formTubes(opts: { diameterIn: number; heightIn: number; count: number; wastePct: number }) {
  const perTubeCuFt = circleArea(opts.diameterIn / 12) * (opts.heightIn / 12);
  const cuFtExact = perTubeCuFt * opts.count;
  const cuFt = withExtra(cuFtExact, opts.wastePct);
  const cuYd = cuFt / CU_FT_PER_CU_YD;
  const perTubeWithWaste = withExtra(perTubeCuFt, opts.wastePct);
  const b80 = bagsNeeded(cuFt, 80);
  return {
    perTubeCuFt,
    cuFtExact,
    cuFt,
    cuYd,
    cuYdOrder: ceilTo(cuYd, YARD_STEP),
    b80,
    b60: bagsNeeded(cuFt, 60),
    b50: bagsNeeded(cuFt, 50),
    /** Fractional on purpose: what one tube eats. Buy by the total. */
    b80PerTube: perTubeWithWaste / BAG_YIELD_CU_FT[80],
    bagWeightLb: b80 * 80,
  };
}
