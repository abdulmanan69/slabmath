/**
 * Math for the non-slab calculators. Pure functions, rounded up wherever
 * the number is something you buy. Footings reuse lib/concrete.ts.
 */
import { BAG_YIELD_CU_FT, ceilSafe, ceilTo, CU_FT_PER_CU_YD, YARD_STEP } from './concrete';

export const BAG_YIELD_40LB = 0.3;
/** QUIKRETE Fast-Setting Concrete Mix, 50 lb bag yield. */
export const FAST_SET_50LB_YIELD = 0.375;

const withExtra = (n: number, pct: number) => n * (1 + pct / 100);

/* Concrete bags -------------------------------------------------- */

export function bagsForVolume(cuFt: number) {
  return {
    b40: ceilSafe(cuFt / BAG_YIELD_40LB),
    b50: ceilSafe(cuFt / BAG_YIELD_CU_FT[50]),
    b60: ceilSafe(cuFt / BAG_YIELD_CU_FT[60]),
    b80: ceilSafe(cuFt / BAG_YIELD_CU_FT[80]),
  };
}

export function concreteBags(lengthFt: number, widthFt: number, thicknessIn: number, wastePct: number) {
  const cuFt = withExtra(lengthFt * widthFt * (thicknessIn / 12), wastePct);
  return { cuFt, cuYd: cuFt / CU_FT_PER_CU_YD, ...bagsForVolume(cuFt) };
}

/* Concrete steps -------------------------------------------------- */

/**
 * Solid poured steps on grade. Step k (1..n) is a block run x (k x rise) x width.
 * Optional top landing: landingDepth x (n x rise) x width.
 */
export function concreteSteps(opts: {
  steps: number;
  riseIn: number;
  runIn: number;
  widthFt: number;
  landingIn: number;
  wastePct: number;
}) {
  const { steps: n, riseIn, runIn, widthFt, landingIn, wastePct } = opts;
  const stairSqIn = runIn * riseIn * ((n * (n + 1)) / 2);
  const landingSqIn = landingIn * riseIn * n;
  const cuFtRaw = ((stairSqIn + landingSqIn) / 144) * widthFt;
  const cuFt = withExtra(cuFtRaw, wastePct);
  const cuYd = cuFt / CU_FT_PER_CU_YD;
  return {
    cuFtRaw,
    cuFt,
    cuYd,
    cuYdOrder: ceilTo(cuYd, YARD_STEP),
    totalRiseIn: n * riseIn,
    ...bagsForVolume(cuFt),
  };
}

/* Fence posts ---------------------------------------------------- */

export const POST_SECTION_SQ_IN = {
  '4x4': 3.5 * 3.5,
  '6x6': 5.5 * 5.5,
  round4: Math.PI * 2 * 2,
  none: 0,
} as const;
export type PostSize = keyof typeof POST_SECTION_SQ_IN;

export function fencePostConcrete(opts: {
  posts: number;
  holeDiameterIn: number;
  holeDepthIn: number;
  gravelIn: number;
  post: PostSize;
}) {
  const { posts, holeDiameterIn, holeDepthIn, gravelIn, post } = opts;
  const concreteDepthIn = Math.max(0, holeDepthIn - gravelIn);
  const holeSqIn = Math.PI * (holeDiameterIn / 2) ** 2;
  const fillSqIn = Math.max(0, holeSqIn - POST_SECTION_SQ_IN[post]);
  const perHoleCuFt = (fillSqIn * concreteDepthIn) / 1728;
  const totalCuFt = perHoleCuFt * posts;
  return {
    concreteDepthIn,
    perHoleCuFt,
    totalCuFt,
    fastSet50: ceilSafe(totalCuFt / FAST_SET_50LB_YIELD),
    b80: ceilSafe(totalCuFt / BAG_YIELD_CU_FT[80]),
    fastSet50PerHole: perHoleCuFt / FAST_SET_50LB_YIELD,
    gravelCuFt: (holeSqIn * gravelIn * posts) / 1728,
  };
}

/* Gravel ---------------------------------------------------------- */

export function gravel(opts: { lengthFt: number; widthFt: number; depthIn: number; tonsPerYd: number; extraPct: number }) {
  const area = opts.lengthFt * opts.widthFt;
  const cuFt = withExtra(area * (opts.depthIn / 12), opts.extraPct);
  const cuYd = cuFt / CU_FT_PER_CU_YD;
  const tons = cuYd * opts.tonsPerYd;
  return { area, cuFt, cuYd, cuYdOrder: ceilTo(cuYd, YARD_STEP), tons, tonsOrder: ceilTo(tons, 0.5) };
}

/* Mulch ----------------------------------------------------------- */

export function mulch(opts: { lengthFt: number; widthFt: number; depthIn: number }) {
  const area = opts.lengthFt * opts.widthFt;
  const cuFt = area * (opts.depthIn / 12);
  const cuYd = cuFt / CU_FT_PER_CU_YD;
  return {
    area,
    cuFt,
    cuYd,
    cuYdOrder: ceilTo(cuYd, YARD_STEP),
    bags2: ceilSafe(cuFt / 2),
    bags3: ceilSafe(cuFt / 3),
  };
}

/* Sod ------------------------------------------------------------- */

/** Common 16 x 24 in sod slab. */
export const SOD_SLAB_SQ_FT = (16 * 24) / 144;

export function sod(opts: { lengthFt: number; widthFt: number; wastePct: number; palletSqFt: number }) {
  const area = opts.lengthFt * opts.widthFt;
  const sqFt = withExtra(area, opts.wastePct);
  return {
    area,
    sqFt: ceilSafe(sqFt),
    slabs: ceilSafe(sqFt / SOD_SLAB_SQ_FT),
    pallets: ceilSafe(sqFt / opts.palletSqFt),
  };
}

/* Pavers ---------------------------------------------------------- */

export function pavers(opts: {
  lengthFt: number;
  widthFt: number;
  paverLengthIn: number;
  paverWidthIn: number;
  wastePct: number;
  baseIn: number;
  sandIn: number;
}) {
  const area = opts.lengthFt * opts.widthFt;
  const paverSqFt = (opts.paverLengthIn * opts.paverWidthIn) / 144;
  const count = ceilSafe(withExtra(area, opts.wastePct) / paverSqFt);
  const baseYd = (area * (opts.baseIn / 12)) / CU_FT_PER_CU_YD;
  const sandYd = (area * (opts.sandIn / 12)) / CU_FT_PER_CU_YD;
  return {
    area,
    count,
    perSqFt: 1 / paverSqFt,
    baseYd,
    baseYdOrder: ceilTo(baseYd, YARD_STEP),
    sandYd,
    sandYdOrder: ceilTo(sandYd, YARD_STEP),
  };
}

/* Paint ----------------------------------------------------------- */

export const DOOR_SQ_FT = 21; // 3 x 7 ft
export const WINDOW_SQ_FT = 15; // 3 x 5 ft

export function paint(opts: {
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  doors: number;
  windows: number;
  coats: number;
  coverageSqFtPerGal: number;
  ceiling: boolean;
}) {
  const walls = 2 * (opts.lengthFt + opts.widthFt) * opts.heightFt;
  const openings = opts.doors * DOOR_SQ_FT + opts.windows * WINDOW_SQ_FT;
  const wallArea = Math.max(0, walls - openings);
  const area = wallArea + (opts.ceiling ? opts.lengthFt * opts.widthFt : 0);
  const gallonsExact = (area * opts.coats) / opts.coverageSqFtPerGal;
  const gallons = ceilSafe(gallonsExact);
  return { wallArea, area, gallonsExact, gallons, quarts: ceilSafe(gallonsExact * 4) };
}

/* Tile ------------------------------------------------------------ */

export function tile(opts: {
  lengthFt: number;
  widthFt: number;
  tileLengthIn: number;
  tileWidthIn: number;
  wastePct: number;
  sqFtPerBox: number;
}) {
  const area = opts.lengthFt * opts.widthFt;
  const sqFt = withExtra(area, opts.wastePct);
  const tileSqFt = (opts.tileLengthIn * opts.tileWidthIn) / 144;
  return {
    area,
    sqFt,
    tiles: ceilSafe(sqFt / tileSqFt),
    boxes: ceilSafe(sqFt / opts.sqFtPerBox),
  };
}

/* Drywall --------------------------------------------------------- */

export function drywall(opts: {
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  ceiling: boolean;
  sheetSqFt: number;
  wastePct: number;
}) {
  const walls = 2 * (opts.lengthFt + opts.widthFt) * opts.heightFt;
  const ceiling = opts.ceiling ? opts.lengthFt * opts.widthFt : 0;
  const area = walls + ceiling;
  return {
    walls,
    ceiling,
    area,
    sheets: ceilSafe(withExtra(area, opts.wastePct) / opts.sheetSqFt),
  };
}

/* Cubic yards (phase 2 stub uses this too) ------------------------ */

export function cubicYards(lengthFt: number, widthFt: number, depthIn: number) {
  const cuFt = lengthFt * widthFt * (depthIn / 12);
  return { cuFt, cuYd: cuFt / CU_FT_PER_CU_YD, cuYdOrder: ceilTo(cuFt / CU_FT_PER_CU_YD, YARD_STEP) };
}
