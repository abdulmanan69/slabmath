/**
 * Field and output definitions for the generic calculator. Each entry pairs
 * inputs with a pure function from lib/tools.ts. Client-side module.
 */
import { fmt, fmtUpTo, fmtYd } from '@/lib/format';
import {
  concreteBags,
  concreteSteps,
  drywall,
  fencePostConcrete,
  gravel,
  mulch,
  paint,
  pavers,
  sod,
  tile,
  cubicYards,
  type PostSize,
} from '@/lib/tools';

export type Rule = 'positive' | 'nonneg' | 'int-positive' | 'int-nonneg';

export type FieldDef =
  | {
      kind: 'number';
      id: string;
      label: string;
      unit?: string;
      unitSpoken?: string;
      prefix?: string;
      default: string;
      rule: Rule;
      hint?: string;
    }
  | {
      kind: 'select';
      id: string;
      label: string;
      default: string;
      options: { value: string; label: string }[];
      hint?: string;
    };

export interface SimpleOutput {
  hero: { label: string; value: string; unit: string };
  stats: { label: string; value: string; sub?: string }[];
  summary: string;
}

export interface SimpleConfig {
  title: string;
  fields: FieldDef[];
  compute: (v: Record<string, number | string>) => SimpleOutput;
}

const n = (v: number | string) => Number(v);

const WASTE_5_10_15 = [
  { value: '0', label: '0%' },
  { value: '5', label: '5%' },
  { value: '10', label: '10%' },
  { value: '15', label: '15%' },
];

const lengthField = (d = '10'): FieldDef => ({
  kind: 'number',
  id: 'length',
  label: 'Length',
  unit: 'ft',
  unitSpoken: 'feet',
  default: d,
  rule: 'positive',
});
const widthField = (d = '10'): FieldDef => ({
  kind: 'number',
  id: 'width',
  label: 'Width',
  unit: 'ft',
  unitSpoken: 'feet',
  default: d,
  rule: 'positive',
});

export const SIMPLE_TOOLS: Record<string, SimpleConfig> = {
  'concrete-bag-calculator': {
    title: 'Bags of concrete',
    fields: [
      lengthField(),
      widthField(),
      { kind: 'number', id: 'thick', label: 'Thickness or depth', unit: 'in', unitSpoken: 'inches', default: '4', rule: 'positive' },
      { kind: 'select', id: 'waste', label: 'Waste factor', default: '5', options: WASTE_5_10_15 },
    ],
    compute: (v) => {
      const r = concreteBags(n(v.length), n(v.width), n(v.thick), n(v.waste));
      return {
        hero: { label: '80 lb bags', value: fmt(r.b80), unit: 'bags' },
        stats: [
          { label: '60 lb bags', value: fmt(r.b60), sub: '0.45 cu ft each' },
          { label: '50 lb bags', value: fmt(r.b50), sub: '0.375 cu ft each' },
          { label: '40 lb bags', value: fmt(r.b40), sub: '0.30 cu ft each' },
          { label: 'Volume', value: `${fmt(r.cuFt, 1)} cu ft`, sub: `${fmtYd(r.cuYd)} cubic yards with waste` },
        ],
        summary:
          r.cuYd >= 1
            ? `That's ${fmt(r.b80)} bags of 80 lb mix, over a yard. Price a ready-mix short load before you haul that many.`
            : `That's ${fmt(r.b80)} bags of 80 lb mix. Small enough to mix yourself.`,
      };
    },
  },

  'concrete-steps-calculator': {
    title: 'Concrete for steps',
    fields: [
      { kind: 'number', id: 'steps', label: 'Number of steps', default: '3', rule: 'int-positive' },
      { kind: 'number', id: 'rise', label: 'Rise per step', unit: 'in', unitSpoken: 'inches', default: '7', rule: 'positive', hint: '7 to 7.75 in is typical.' },
      { kind: 'number', id: 'run', label: 'Tread depth (run)', unit: 'in', unitSpoken: 'inches', default: '11', rule: 'positive', hint: '10 to 12 in is typical.' },
      { kind: 'number', id: 'width', label: 'Step width', unit: 'ft', unitSpoken: 'feet', default: '4', rule: 'positive' },
      { kind: 'number', id: 'landing', label: 'Top landing depth', unit: 'in', unitSpoken: 'inches', default: '0', rule: 'nonneg', hint: 'Leave 0 if the top step meets a door sill or porch.' },
      { kind: 'select', id: 'waste', label: 'Waste factor', default: '10', options: WASTE_5_10_15 },
    ],
    compute: (v) => {
      const r = concreteSteps({
        steps: n(v.steps),
        riseIn: n(v.rise),
        runIn: n(v.run),
        widthFt: n(v.width),
        landingIn: n(v.landing),
        wastePct: n(v.waste),
      });
      return {
        hero: { label: 'Cubic yards to order', value: fmtYd(r.cuYdOrder), unit: 'yd³' },
        stats: [
          { label: '80 lb bags', value: fmt(r.b80), sub: 'if you mix it yourself' },
          { label: '60 lb bags', value: fmt(r.b60) },
          { label: 'Volume', value: `${fmt(r.cuFt, 1)} cu ft`, sub: `${fmtYd(r.cuYd)} yd³ exact with waste` },
          { label: 'Total rise', value: `${fmtUpTo(r.totalRiseIn, 2)} in`, sub: 'bottom of first step to top of last' },
        ],
        summary: `Solid steps take ${fmtYd(r.cuYd)} cubic yards. That's ${fmt(r.b80)} bags of 80 lb mix or ${fmtYd(r.cuYdOrder)} yards of ready-mix.`,
      };
    },
  },

  'fence-post-concrete-calculator': {
    title: 'Concrete for fence posts',
    fields: [
      { kind: 'number', id: 'posts', label: 'Number of posts', default: '10', rule: 'int-positive' },
      { kind: 'number', id: 'dia', label: 'Hole diameter', unit: 'in', unitSpoken: 'inches', default: '10', rule: 'positive', hint: 'About 3 times the post width.' },
      { kind: 'number', id: 'depth', label: 'Hole depth', unit: 'in', unitSpoken: 'inches', default: '30', rule: 'positive' },
      { kind: 'number', id: 'gravel', label: 'Gravel in the bottom', unit: 'in', unitSpoken: 'inches', default: '6', rule: 'nonneg' },
      {
        kind: 'select',
        id: 'post',
        label: 'Post size',
        default: '4x4',
        options: [
          { value: '4x4', label: '4x4 (3.5 x 3.5 in)' },
          { value: '6x6', label: '6x6 (5.5 x 5.5 in)' },
          { value: 'round4', label: '4 in round' },
          { value: 'none', label: 'Solid pier, no post' },
        ],
      },
    ],
    compute: (v) => {
      const r = fencePostConcrete({
        posts: n(v.posts),
        holeDiameterIn: n(v.dia),
        holeDepthIn: n(v.depth),
        gravelIn: n(v.gravel),
        post: v.post as PostSize,
      });
      return {
        hero: { label: '50 lb fast-setting bags', value: fmt(r.fastSet50), unit: 'bags' },
        stats: [
          { label: 'Per hole', value: `${fmt(r.fastSet50PerHole, 1)} bags`, sub: '50 lb fast-setting' },
          { label: '80 lb standard bags', value: fmt(r.b80), sub: 'if you mix it wet' },
          { label: 'Concrete', value: `${fmt(r.totalCuFt, 1)} cu ft`, sub: `${fmt(r.concreteDepthIn)} in deep per hole` },
          { label: 'Gravel', value: `${fmt(r.gravelCuFt, 1)} cu ft`, sub: 'for drainage under each post' },
        ],
        summary: `Buy ${fmt(r.fastSet50)} bags of 50 lb fast-setting mix, about ${fmt(r.fastSet50PerHole, 1)} per hole. Grab one extra for the hole that comes out wide.`,
      };
    },
  },

  'gravel-calculator': {
    title: 'Gravel',
    fields: [
      lengthField(),
      widthField(),
      { kind: 'number', id: 'depth', label: 'Depth', unit: 'in', unitSpoken: 'inches', default: '4', rule: 'positive' },
      {
        kind: 'number',
        id: 'density',
        label: 'Weight per cubic yard',
        unit: 'tons',
        unitSpoken: 'tons',
        default: '1.4',
        rule: 'positive',
        hint: 'Ask your yard. Most gravel and crushed stone runs 1.3 to 1.5 tons per yard.',
      },
      { kind: 'select', id: 'extra', label: 'Extra for compaction', default: '10', options: WASTE_5_10_15 },
    ],
    compute: (v) => {
      const r = gravel({
        lengthFt: n(v.length),
        widthFt: n(v.width),
        depthIn: n(v.depth),
        tonsPerYd: n(v.density),
        extraPct: n(v.extra),
      });
      return {
        hero: { label: 'Cubic yards to order', value: fmtYd(r.cuYdOrder), unit: 'yd³' },
        stats: [
          { label: 'Tons to order', value: fmtUpTo(r.tonsOrder, 1), sub: `${fmt(r.tons, 2)} tons exact` },
          { label: 'Area', value: `${fmt(r.area)} sq ft` },
          { label: 'Volume', value: `${fmt(r.cuFt, 1)} cu ft`, sub: `${fmtYd(r.cuYd)} yd³ exact` },
        ],
        summary: `Order ${fmtYd(r.cuYdOrder)} cubic yards, or ${fmtUpTo(r.tonsOrder, 1)} tons if your yard sells by weight.`,
      };
    },
  },

  'mulch-calculator': {
    title: 'Mulch',
    fields: [
      lengthField('20'),
      widthField('10'),
      { kind: 'number', id: 'depth', label: 'Depth', unit: 'in', unitSpoken: 'inches', default: '3', rule: 'positive', hint: '2 to 3 in for most beds.' },
    ],
    compute: (v) => {
      const r = mulch({ lengthFt: n(v.length), widthFt: n(v.width), depthIn: n(v.depth) });
      return {
        hero: { label: 'Cubic yards (bulk)', value: fmtYd(r.cuYdOrder), unit: 'yd³' },
        stats: [
          { label: '2 cu ft bags', value: fmt(r.bags2), sub: 'the common big-box bag' },
          { label: '3 cu ft bags', value: fmt(r.bags3) },
          { label: 'Volume', value: `${fmt(r.cuFt, 1)} cu ft`, sub: `${fmtYd(r.cuYd)} yd³ exact` },
        ],
        summary: `That's ${fmtYd(r.cuYd)} cubic yards, or ${fmt(r.bags2)} bags at 2 cubic feet. One yard is 13.5 of those bags, so price bulk delivery on bigger beds.`,
      };
    },
  },

  'sod-calculator': {
    title: 'Sod',
    fields: [
      lengthField('30'),
      widthField('20'),
      { kind: 'select', id: 'waste', label: 'Waste for cuts', default: '5', options: WASTE_5_10_15 },
      {
        kind: 'number',
        id: 'pallet',
        label: 'Square feet per pallet',
        unit: 'sq ft',
        unitSpoken: 'square feet',
        default: '450',
        rule: 'positive',
        hint: 'Varies by farm. Ask when you order.',
      },
    ],
    compute: (v) => {
      const r = sod({ lengthFt: n(v.length), widthFt: n(v.width), wastePct: n(v.waste), palletSqFt: n(v.pallet) });
      return {
        hero: { label: 'Square feet to order', value: fmt(r.sqFt), unit: 'sq ft' },
        stats: [
          { label: 'Pallets', value: fmt(r.pallets), sub: `at ${fmt(n(v.pallet))} sq ft each` },
          { label: '16 x 24 in slabs', value: fmt(r.slabs), sub: '2.67 sq ft each' },
          { label: 'Lawn area', value: `${fmt(r.area)} sq ft`, sub: 'before waste' },
        ],
        summary: `Order ${fmt(r.sqFt)} square feet. Lay it the day it arrives.`,
      };
    },
  },

  'paver-calculator': {
    title: 'Pavers',
    fields: [
      lengthField('12'),
      widthField('10'),
      { kind: 'number', id: 'pl', label: 'Paver length', unit: 'in', unitSpoken: 'inches', default: '8', rule: 'positive' },
      { kind: 'number', id: 'pw', label: 'Paver width', unit: 'in', unitSpoken: 'inches', default: '4', rule: 'positive' },
      {
        kind: 'select',
        id: 'waste',
        label: 'Waste for cuts',
        default: '10',
        options: [
          { value: '5', label: '5% (straight lay, few cuts)' },
          { value: '10', label: '10% (running bond)' },
          { value: '15', label: '15% (herringbone or curves)' },
        ],
      },
      { kind: 'number', id: 'base', label: 'Gravel base depth', unit: 'in', unitSpoken: 'inches', default: '4', rule: 'nonneg', hint: '4 in for patios and walks, 6 to 8 in for driveways.' },
    ],
    compute: (v) => {
      const r = pavers({
        lengthFt: n(v.length),
        widthFt: n(v.width),
        paverLengthIn: n(v.pl),
        paverWidthIn: n(v.pw),
        wastePct: n(v.waste),
        baseIn: n(v.base),
        sandIn: 1,
      });
      return {
        hero: { label: 'Pavers to buy', value: fmt(r.count), unit: 'pavers' },
        stats: [
          { label: 'Base gravel', value: `${fmtYd(r.baseYdOrder)} yd³`, sub: `${fmt(n(v.base))} in compacted` },
          { label: 'Bedding sand', value: `${fmtYd(r.sandYdOrder)} yd³`, sub: '1 in screeded' },
          { label: 'Area', value: `${fmt(r.area)} sq ft`, sub: `${fmt(r.perSqFt, 2)} pavers per sq ft` },
        ],
        summary: `Buy ${fmt(r.count)} pavers, ${fmtYd(r.baseYdOrder)} yards of base gravel and ${fmtYd(r.sandYdOrder)} yards of sand.`,
      };
    },
  },

  'paint-calculator': {
    title: 'Paint',
    fields: [
      { kind: 'number', id: 'length', label: 'Room length', unit: 'ft', unitSpoken: 'feet', default: '12', rule: 'positive' },
      { kind: 'number', id: 'width', label: 'Room width', unit: 'ft', unitSpoken: 'feet', default: '12', rule: 'positive' },
      { kind: 'number', id: 'height', label: 'Wall height', unit: 'ft', unitSpoken: 'feet', default: '8', rule: 'positive' },
      { kind: 'number', id: 'doors', label: 'Doors', default: '1', rule: 'int-nonneg' },
      { kind: 'number', id: 'windows', label: 'Windows', default: '2', rule: 'int-nonneg' },
      { kind: 'select', id: 'coats', label: 'Coats', default: '2', options: [{ value: '1', label: '1 coat' }, { value: '2', label: '2 coats' }, { value: '3', label: '3 coats' }] },
      { kind: 'number', id: 'coverage', label: 'Coverage per gallon', unit: 'sq ft', unitSpoken: 'square feet', default: '350', rule: 'positive', hint: 'Check the can. Most interior paint says 350 to 400.' },
      { kind: 'select', id: 'ceiling', label: 'Paint the ceiling too?', default: '0', options: [{ value: '0', label: 'No, walls only' }, { value: '1', label: 'Yes, same paint' }] },
    ],
    compute: (v) => {
      const r = paint({
        lengthFt: n(v.length),
        widthFt: n(v.width),
        heightFt: n(v.height),
        doors: n(v.doors),
        windows: n(v.windows),
        coats: n(v.coats),
        coverageSqFtPerGal: n(v.coverage),
        ceiling: v.ceiling === '1',
      });
      return {
        hero: { label: 'Gallons to buy', value: fmt(r.gallons), unit: 'gal' },
        stats: [
          { label: 'Exact', value: `${fmt(r.gallonsExact, 2)} gal`, sub: `or ${fmt(r.quarts)} quarts` },
          { label: 'Paintable area', value: `${fmt(r.area)} sq ft`, sub: 'doors and windows taken out' },
        ],
        summary:
          r.gallons <= 1 && r.quarts < 4
            ? `You need ${fmt(r.quarts)} quarts. A gallon is often cheaper than ${fmt(r.quarts)} quarts, so price both.`
            : `Buy ${fmt(r.gallons)} gallon${r.gallons === 1 ? '' : 's'}. Pour the cans into one bucket first so the color matches wall to wall.`,
      };
    },
  },

  'tile-calculator': {
    title: 'Tile',
    fields: [
      lengthField(),
      widthField(),
      { kind: 'number', id: 'tl', label: 'Tile length', unit: 'in', unitSpoken: 'inches', default: '12', rule: 'positive' },
      { kind: 'number', id: 'tw', label: 'Tile width', unit: 'in', unitSpoken: 'inches', default: '12', rule: 'positive' },
      {
        kind: 'select',
        id: 'waste',
        label: 'Waste for cuts',
        default: '10',
        options: [
          { value: '5', label: '5% (big, simple room)' },
          { value: '10', label: '10% (standard)' },
          { value: '15', label: '15% (diagonal or herringbone)' },
        ],
      },
      { kind: 'number', id: 'box', label: 'Square feet per box', unit: 'sq ft', unitSpoken: 'square feet', default: '10', rule: 'positive', hint: 'Printed on the box label.' },
    ],
    compute: (v) => {
      const r = tile({
        lengthFt: n(v.length),
        widthFt: n(v.width),
        tileLengthIn: n(v.tl),
        tileWidthIn: n(v.tw),
        wastePct: n(v.waste),
        sqFtPerBox: n(v.box),
      });
      return {
        hero: { label: 'Boxes to buy', value: fmt(r.boxes), unit: 'boxes' },
        stats: [
          { label: 'Tiles', value: fmt(r.tiles), sub: 'with waste' },
          { label: 'Coverage needed', value: `${fmt(r.sqFt, 1)} sq ft`, sub: `${fmt(r.area)} sq ft before waste` },
        ],
        summary: `Buy ${fmt(r.boxes)} boxes, all from the same lot number. Keep one leftover box for future repairs.`,
      };
    },
  },

  'drywall-calculator': {
    title: 'Drywall',
    fields: [
      { kind: 'number', id: 'length', label: 'Room length', unit: 'ft', unitSpoken: 'feet', default: '12', rule: 'positive' },
      { kind: 'number', id: 'width', label: 'Room width', unit: 'ft', unitSpoken: 'feet', default: '12', rule: 'positive' },
      { kind: 'number', id: 'height', label: 'Wall height', unit: 'ft', unitSpoken: 'feet', default: '8', rule: 'positive' },
      { kind: 'select', id: 'ceiling', label: 'Include the ceiling?', default: '1', options: [{ value: '1', label: 'Yes' }, { value: '0', label: 'No, walls only' }] },
      {
        kind: 'select',
        id: 'sheet',
        label: 'Sheet size',
        default: '32',
        options: [
          { value: '32', label: '4 x 8 ft (32 sq ft)' },
          { value: '40', label: '4 x 10 ft (40 sq ft)' },
          { value: '48', label: '4 x 12 ft (48 sq ft)' },
        ],
      },
      { kind: 'select', id: 'waste', label: 'Waste factor', default: '10', options: WASTE_5_10_15 },
    ],
    compute: (v) => {
      const r = drywall({
        lengthFt: n(v.length),
        widthFt: n(v.width),
        heightFt: n(v.height),
        ceiling: v.ceiling === '1',
        sheetSqFt: n(v.sheet),
        wastePct: n(v.waste),
      });
      return {
        hero: { label: 'Sheets to buy', value: fmt(r.sheets), unit: 'sheets' },
        stats: [
          { label: 'Walls', value: `${fmt(r.walls)} sq ft` },
          { label: 'Ceiling', value: `${fmt(r.ceiling)} sq ft` },
          { label: 'Total', value: `${fmt(r.area)} sq ft`, sub: 'openings not subtracted' },
        ],
        summary: `Buy ${fmt(r.sheets)} sheets. Doors and windows are left in on purpose: the cutouts become your scrap.`,
      };
    },
  },

  'cubic-yard-calculator': {
    title: 'Cubic yards',
    fields: [
      lengthField(),
      widthField(),
      { kind: 'number', id: 'depth', label: 'Depth', unit: 'in', unitSpoken: 'inches', default: '4', rule: 'positive' },
    ],
    compute: (v) => {
      const r = cubicYards(n(v.length), n(v.width), n(v.depth));
      return {
        hero: { label: 'Cubic yards', value: fmtYd(r.cuYdOrder), unit: 'yd³' },
        stats: [{ label: 'Exact', value: `${fmt(r.cuYd, 3)} yd³`, sub: `${fmt(r.cuFt, 1)} cu ft` }],
        summary: `That's ${fmtYd(r.cuYd)} cubic yards before waste.`,
      };
    },
  },
};
