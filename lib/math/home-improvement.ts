/**
 * Math for the roofing, deck, fence-cost and sod-cost calculators.
 * Pure functions. Anything a person buys rounds up (ceilSafe).
 *
 * Generic primitives first; every tool below is built from them.
 * Prices and product specs are dated in comments and checked 2026-11-28.
 */
import { ceilSafe } from '../concrete';
import { fencePostConcrete, type PostSize } from '../tools';

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

/** Sloped length per foot of level run: sqrt(rise² + run²) / run. 6-in-12 -> 1.118. */
export function pitchFactor(rise: number, run = 12): number {
  return Math.sqrt(rise * rise + run * run) / run;
}

/**
 * Hip or valley length per foot of common run, where two equal-pitch planes meet
 * at 45° in plan: sqrt(rise² + 2·run²) / run. 6-in-12 -> 1.5.
 */
export function hipFactor(rise: number, run = 12): number {
  return Math.sqrt(rise * rise + 2 * run * run) / run;
}

/**
 * How many members (joists, posts) along a run when they can be no more than
 * `spacingIn` apart. With ends: one at each end plus whatever fits between.
 * Without ends: only the interior ones. A run of 0 or less needs none.
 *
 * countAlongRun(12, 16, { includeEnds: true }) === 10  (9 bays of 16 in, 10 joists)
 */
export function countAlongRun(lengthFt: number, spacingIn: number, opts: { includeEnds: boolean }): number {
  if (!(lengthFt > 0) || !(spacingIn > 0)) return 0;
  const bays = ceilSafe((lengthFt * 12) / spacingIn);
  return opts.includeEnds ? bays + 1 : Math.max(0, bays - 1);
}

/** Units to buy to cover an area, with waste added first. Rounds up. */
export function unitsForArea(area: number, unitCoverage: number, wastePct: number): number {
  if (!(area > 0) || !(unitCoverage > 0)) return 0;
  return ceilSafe((area * (1 + wastePct / 100)) / unitCoverage);
}

export interface Range {
  low: number;
  high: number;
}

/** Quantity times a low and a high unit price. */
export function costRange(qty: number, low: number, high: number): Range {
  return { low: qty * low, high: qty * high };
}

/** Add ranges together. */
export function sumRanges(...ranges: Range[]): Range {
  return ranges.reduce((a, r) => ({ low: a.low + r.low, high: a.high + r.high }), { low: 0, high: 0 });
}

/* ------------------------------------------------------------------ */
/* Roofing                                                             */
/* ------------------------------------------------------------------ */

/** A roofing square is 100 sq ft of roof surface. */
export const SQ_FT_PER_SQUARE = 100;
/** IRC R905.2.2: asphalt shingles only on slopes of 2:12 or steeper. */
export const MIN_SHINGLE_PITCH = 2;
/** IRC R905.1.1: two layers of underlayment from 2:12 up to 4:12. */
export const DOUBLE_UNDERLAYMENT_BELOW_PITCH = 4;
/** Drip edge sells in 10 ft pieces; IRC R905.2.8.5 wants adjacent pieces lapped at least 2 in. */
export const DRIP_EDGE_PIECE_FT = 10;
export const DRIP_EDGE_LAP_FT = 2 / 12;

export type RoofShape = 'gable' | 'hip';

export interface RoofInput {
  /** Footprint length along the ridge, overhangs included. */
  lengthFt: number;
  /** Footprint width, eave to eave, overhangs included. */
  widthFt: number;
  /** Rise in inches per 12 in of run. */
  pitch: number;
  shape: RoofShape;
  wastePct: number;
  bundlesPerSquare: number;
  underlaymentSqFtPerRoll: number;
  starterLfPerBundle: number;
  capLfPerBundle: number;
}

export function roofing(i: RoofInput) {
  const pf = pitchFactor(i.pitch);
  const footprint = i.lengthFt * i.widthFt;
  // Every plane of an equal-pitch roof has the same slope, so area = footprint x pitch factor.
  const area = footprint * pf;
  const squares = area / SQ_FT_PER_SQUARE;
  const squaresWithWaste = squares * (1 + i.wastePct / 100);
  const bundles = ceilSafe(squaresWithWaste * i.bundlesPerSquare);

  const layers = i.pitch < DOUBLE_UNDERLAYMENT_BELOW_PITCH ? 2 : 1;
  const underlaymentRolls = unitsForArea(area * layers, i.underlaymentSqFtPerRoll, i.wastePct);

  let eavesFt: number;
  let rakesFt: number;
  let ridgeFt: number;
  let hipsFt: number;
  if (i.shape === 'gable') {
    eavesFt = 2 * i.lengthFt;
    // Four rake edges, each half the width times the pitch factor.
    rakesFt = 2 * i.widthFt * pf;
    ridgeFt = i.lengthFt;
    hipsFt = 0;
  } else {
    const long = Math.max(i.lengthFt, i.widthFt);
    const short = Math.min(i.lengthFt, i.widthFt);
    eavesFt = 2 * (long + short);
    rakesFt = 0;
    ridgeFt = long - short;
    hipsFt = 4 * (short / 2) * hipFactor(i.pitch);
  }

  const dripEdgeFt = eavesFt + rakesFt;
  const starterFt = eavesFt + rakesFt;
  const capFt = ridgeFt + hipsFt;

  return {
    pitchFactor: pf,
    footprint,
    area,
    squares,
    squaresWithWaste,
    bundles,
    layers,
    underlaymentRolls,
    eavesFt,
    rakesFt,
    ridgeFt,
    hipsFt,
    dripEdgeFt,
    dripEdgePieces: ceilSafe(dripEdgeFt / (DRIP_EDGE_PIECE_FT - DRIP_EDGE_LAP_FT)),
    starterFt,
    starterBundles: ceilSafe(starterFt / i.starterLfPerBundle),
    capFt,
    capBundles: ceilSafe(capFt / i.capLfPerBundle),
  };
}

/** This Old House, updated 2026-03-12: asphalt shingle roof installed, $3.44 to $12 per sq ft of roof. */
export const ROOF_INSTALLED_PER_SQ_FT: Range = { low: 3.44, high: 12 };

/* ------------------------------------------------------------------ */
/* Deck                                                                */
/* ------------------------------------------------------------------ */

export type DeckMaterial = 'pt54' | 'pt2x6' | 'cedar' | 'composite' | 'pvc';

/**
 * Decking material cost per sq ft of deck, boards only.
 * Lawn Love deck cost guide, updated 2026-10-26. PVC is a single figure there.
 */
export const DECKING_PER_SQ_FT: Record<DeckMaterial, Range> = {
  pt54: { low: 2, high: 3.75 },
  pt2x6: { low: 2, high: 3.75 },
  cedar: { low: 3.4, high: 6 },
  composite: { low: 8.2, high: 13.3 },
  pvc: { low: 10, high: 10 },
};

/** Lawn Love, 2026-10-26: a pro-built deck averages about $21 per sq ft. */
export const DECK_INSTALLED_AVG_PER_SQ_FT = 21;

/**
 * Max joist spacing for decking laid square to the joists.
 * 5/4 wood: 16 in, per IRC Table R507.7 as cited by Fine Homebuilding.
 * 2x wood: 24 in is the widest option offered; Trex notes thicker wood boards may allow it.
 * Composite and PVC follow the maker; Trex says 16 in or less. Those are advisory.
 */
export const MAX_JOIST_SPACING_IN: Record<DeckMaterial, { maxIn: number; code: boolean }> = {
  pt54: { maxIn: 16, code: true },
  pt2x6: { maxIn: 24, code: true },
  cedar: { maxIn: 16, code: true },
  composite: { maxIn: 16, code: false },
  pvc: { maxIn: 16, code: false },
};

export interface DeckInput {
  /** Along the house. Boards run this way. */
  lengthFt: number;
  /** Out from the house. Joists run this way. */
  depthFt: number;
  boardWidthIn: number;
  gapIn: number;
  boardLengthFt: number;
  joistSpacingIn: number;
  attachment: 'ledger' | 'freestanding';
  postSpacingFt: number;
  fastener: 'screws' | 'hidden';
  wastePct: number;
}

/** Face screws per board at each joist. */
export const SCREWS_PER_CROSSING = 2;
/** Hidden clips: one per board edge at each joist. */
export const CLIPS_PER_CROSSING = 1;

export function deck(i: DeckInput) {
  const area = i.lengthFt * i.depthFt;
  const rows = ceilSafe((i.depthFt * 12) / (i.boardWidthIn + i.gapIn));
  const extra = 1 + i.wastePct / 100;
  const deckingLf = rows * i.lengthFt * extra;
  // A board at least as long as the deck covers whole rows; its short offcut is scrap.
  // Shorter boards butt-join, and the cut ends land in other rows, so count by length.
  const rowsPerBoard = Math.floor(i.boardLengthFt / i.lengthFt + 1e-9);
  const boards = rowsPerBoard >= 1 ? ceilSafe((rows / rowsPerBoard) * extra) : ceilSafe(deckingLf / i.boardLengthFt);

  const joists = countAlongRun(i.lengthFt, i.joistSpacingIn, { includeEnds: true });
  const beams = i.attachment === 'ledger' ? 1 : 2;
  const postsPerBeam = countAlongRun(i.lengthFt, i.postSpacingFt * 12, { includeEnds: true });
  const posts = beams * postsPerBeam;

  const crossings = rows * joists;
  const perCrossing = i.fastener === 'screws' ? SCREWS_PER_CROSSING : CLIPS_PER_CROSSING;
  const fasteners = ceilSafe(crossings * perCrossing * (1 + i.wastePct / 100));

  return {
    area,
    rows,
    deckingLf,
    boards,
    joists,
    joistLengthFt: i.depthFt,
    beams,
    beamLengthFt: i.lengthFt,
    postsPerBeam,
    posts,
    fasteners,
    /** Ledger plus rim, or two rims on a freestanding deck. */
    bandLf: 2 * i.lengthFt,
  };
}

/* ------------------------------------------------------------------ */
/* Fence                                                               */
/* ------------------------------------------------------------------ */

/**
 * Ergeon wood fence cost guide, updated 2026-07-01.
 * Installed wood fence: $31 to $50 per linear foot. Walk gate: $245 to $568.
 * 6 ft picket prices by wood.
 */
export const FENCE_INSTALLED_PER_LF: Range = { low: 31, high: 50 };
export const WALK_GATE_INSTALLED: Range = { low: 245, high: 568 };
export type PicketWood = 'pine' | 'cedar' | 'spruce' | 'redwood';
export const PICKET_PRICE: Record<PicketWood, Range> = {
  pine: { low: 2, high: 3 },
  cedar: { low: 2, high: 4 },
  spruce: { low: 3, high: 4 },
  redwood: { low: 5, high: 10 },
};
/** Gravel in the bottom of each post hole, inches. */
export const FENCE_GRAVEL_IN = 6;

export interface FenceRun {
  lengthFt: number;
  gates: number;
}

export interface FenceInput {
  runs: FenceRun[];
  gateWidthFt: number;
  layout: 'open' | 'closed';
  postSpacingFt: number;
  style: 'pickets' | 'panels';
  railsPerBay: number;
  picketWidthIn: number;
  picketGapIn: number;
  /** Spare pickets for splits and cuts. */
  wastePct: number;
  post: PostSize;
  holeDiameterIn: number;
  holeDepthIn: number;
}

export type FenceResult =
  | {
      ok: true;
      totalRunFt: number;
      fencedFt: number;
      gates: number;
      bays: number;
      posts: number;
      rails: number;
      pickets: number;
      panels: number;
      concreteBags50: number;
      concreteBags80: number;
      concreteCuFt: number;
    }
  | { ok: false; error: string; field: string };

/**
 * Posts: each run is laid out in bays no wider than the post spacing, with an
 * end post, and each gate adds one post (the gate splits the run). Runs share
 * corner posts: an open line shares runs - 1, a closed loop shares one per run.
 * Assumes gates land between two posts, not mid-bay.
 */
export function fence(i: FenceInput): FenceResult {
  if (i.layout === 'closed' && i.runs.length < 3) {
    return { ok: false, error: 'A closed loop needs at least 3 runs. Add runs or pick an open layout.', field: 'layout' };
  }
  const spacingIn = i.postSpacingFt * 12;
  let bays = 0;
  let posts = 0;
  let fencedFt = 0;
  let totalRunFt = 0;
  let gates = 0;
  for (let k = 0; k < i.runs.length; k++) {
    const r = i.runs[k];
    const fenced = r.lengthFt - r.gates * i.gateWidthFt;
    if (fenced < -1e-9) {
      return { ok: false, error: `Run ${k + 1} is shorter than its gates. Make the run longer or use fewer or narrower gates.`, field: 'runs' };
    }
    const b = fenced > 0 ? ceilSafe((fenced * 12) / spacingIn) : 0;
    bays += b;
    posts += b + 1 + r.gates;
    fencedFt += Math.max(0, fenced);
    totalRunFt += r.lengthFt;
    gates += r.gates;
  }
  posts -= i.layout === 'closed' ? i.runs.length : i.runs.length - 1;

  const pickets = i.style === 'pickets' ? unitsForArea(fencedFt * 12, i.picketWidthIn + i.picketGapIn, i.wastePct) : 0;
  const panels = i.style === 'panels' ? bays : 0;
  const rails = i.style === 'pickets' ? bays * i.railsPerBay : 0;

  const c = fencePostConcrete({
    posts,
    holeDiameterIn: i.holeDiameterIn,
    holeDepthIn: i.holeDepthIn,
    gravelIn: FENCE_GRAVEL_IN,
    post: i.post,
  });

  return {
    ok: true,
    totalRunFt,
    fencedFt,
    gates,
    bays,
    posts,
    rails,
    pickets,
    panels,
    concreteBags50: c.fastSet50,
    concreteBags80: c.b80,
    concreteCuFt: c.totalCuFt,
  };
}

/* ------------------------------------------------------------------ */
/* Sod cost                                                            */
/* ------------------------------------------------------------------ */

export type Grass =
  | 'bahia'
  | 'rye'
  | 'bluegrass'
  | 'fescue'
  | 'staugustine'
  | 'bermuda'
  | 'zoysia'
  | 'bentgrass'
  | 'centipede';

/** LawnStarter sod price guide, updated 2026-10-05. Sod material, $ per sq ft. */
export const SOD_PER_SQ_FT: Record<Grass, Range> = {
  bahia: { low: 0.2, high: 0.33 },
  rye: { low: 0.28, high: 0.58 },
  bluegrass: { low: 0.29, high: 0.43 },
  fescue: { low: 0.32, high: 0.67 },
  staugustine: { low: 0.41, high: 0.86 },
  bermuda: { low: 0.44, high: 0.83 },
  zoysia: { low: 0.47, high: 0.72 },
  bentgrass: { low: 0.53, high: 0.66 },
  centipede: { low: 0.78, high: 0.85 },
};
/** LawnStarter, 2026-10-05. */
export const SOD_DELIVERY: Range = { low: 65, high: 230 };
export const SOD_LABOR_PER_SQ_FT: Range = { low: 0.55, high: 1 };
export const SOD_TILL_GRADE_PER_SQ_FT: Range = { low: 0.9, high: 2 };
export const SOD_REMOVE_LAWN_PER_SQ_FT: Range = { low: 0.88, high: 1.84 };

export type SodPrep = 'none' | 'till' | 'remove' | 'both';

export interface SodCostInput {
  areaSqFt: number;
  wastePct: number;
  palletSqFt: number;
  grass: Grass;
  buyBy: 'sqft' | 'pallet';
  /** Your quote per sq ft. 0 = use the grass range. */
  quotePerSqFt: number;
  /** Your delivery fee. Negative = not entered, use the typical range. 0 = pickup. */
  deliveryFee: number;
  labor: 'diy' | 'pro';
  prep: SodPrep;
}

export function sodCost(i: SodCostInput) {
  const orderSqFt = ceilSafe(i.areaSqFt * (1 + i.wastePct / 100));
  const pallets = ceilSafe(orderSqFt / i.palletSqFt);
  const billedSqFt = i.buyBy === 'pallet' ? pallets * i.palletSqFt : orderSqFt;

  const grass = SOD_PER_SQ_FT[i.grass];
  const sod = i.quotePerSqFt > 0 ? costRange(billedSqFt, i.quotePerSqFt, i.quotePerSqFt) : costRange(billedSqFt, grass.low, grass.high);
  const delivery = i.deliveryFee >= 0 ? { low: i.deliveryFee, high: i.deliveryFee } : SOD_DELIVERY;
  const labor = i.labor === 'pro' ? costRange(i.areaSqFt, SOD_LABOR_PER_SQ_FT.low, SOD_LABOR_PER_SQ_FT.high) : { low: 0, high: 0 };
  const till = i.prep === 'till' || i.prep === 'both' ? costRange(i.areaSqFt, SOD_TILL_GRADE_PER_SQ_FT.low, SOD_TILL_GRADE_PER_SQ_FT.high) : { low: 0, high: 0 };
  const remove = i.prep === 'remove' || i.prep === 'both' ? costRange(i.areaSqFt, SOD_REMOVE_LAWN_PER_SQ_FT.low, SOD_REMOVE_LAWN_PER_SQ_FT.high) : { low: 0, high: 0 };
  const prep = sumRanges(till, remove);
  const total = sumRanges(sod, delivery, labor, prep);

  return {
    orderSqFt,
    pallets,
    billedSqFt,
    sod,
    delivery,
    labor,
    prep,
    total,
    perSqFt: { low: total.low / i.areaSqFt, high: total.high / i.areaSqFt },
  };
}
