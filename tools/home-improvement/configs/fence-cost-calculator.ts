/**
 * Fence takeoff and cost: posts from run lengths, spacing, corners and gates;
 * rails; pickets or panels; post concrete (fencePostConcrete); material cost
 * low/high and a pro-installed range.
 */
import { fmt, fmtMoney0 } from '@/lib/format';
import {
  FENCE_GRAVEL_IN,
  FENCE_INSTALLED_PER_LF,
  PICKET_PRICE,
  WALK_GATE_INSTALLED,
  costRange,
  fence,
  sumRanges,
  type PicketWood,
} from '@/lib/math/home-improvement';
import type { PostSize } from '@/lib/tools';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const money = (r: { low: number; high: number }) =>
  Math.round(r.low) === Math.round(r.high) ? fmtMoney0(r.low) : `${fmtMoney0(r.low)}–${fmtMoney0(r.high)}`;

const config: SimpleConfig = {
  title: 'Fence materials and cost',
  fields: [
    {
      kind: 'rows',
      id: 'runs',
      label: 'Fence runs',
      itemLabel: 'Run',
      hint: 'One run per straight side, corner to corner. Put each gate in the run it sits in.',
      fields: [
        { kind: 'number', id: 'length', label: 'Length', unit: 'ft', unitSpoken: 'feet', default: '', rule: 'positive', max: 5000 },
        { kind: 'number', id: 'gates', label: 'Gates in this run', default: '0', rule: 'int-nonneg', max: 20 },
      ],
      default: [
        { length: '40', gates: '1' },
        { length: '60', gates: '0' },
        { length: '40', gates: '0' },
      ],
      minRows: 1,
      maxRows: 12,
    },
    {
      kind: 'select',
      id: 'layout',
      label: 'How the runs connect',
      default: 'open',
      options: [
        { value: 'open', label: 'End to end, open at both ends' },
        { value: 'closed', label: 'Closed loop, last run meets the first' },
      ],
      hint: 'A yard fenced to the house on both sides is open.',
    },
    { kind: 'number', id: 'gateWidth', label: 'Gate width', unit: 'ft', unitSpoken: 'feet', default: '4', rule: 'positive', max: 20, hint: '3 ft for people, 4 ft for mowers and carts.' },
    {
      kind: 'select',
      id: 'spacing',
      label: 'Max post spacing',
      default: '8',
      options: [
        { value: '6', label: '6 ft (windy sites, 6 ft panels)' },
        { value: '8', label: '8 ft (standard wood)' },
      ],
    },
    {
      kind: 'select',
      id: 'style',
      label: 'Build',
      default: 'pickets',
      options: [
        { value: 'pickets', label: 'Stick-built: rails and pickets' },
        { value: 'panels', label: 'Pre-built panels' },
      ],
    },
    {
      kind: 'select',
      id: 'rails',
      label: 'Rails per bay (stick-built)',
      default: '3',
      options: [
        { value: '2', label: '2 rails (short fence, or 2x6 rails)' },
        { value: '3', label: '3 rails (privacy fence, 2x4 rails)' },
      ],
    },
    { kind: 'number', id: 'picketWidth', label: 'Picket width', unit: 'in', unitSpoken: 'inches', default: '5.5', rule: 'positive', max: 12, hint: 'A 1x6 picket is 5.5 in wide.' },
    { kind: 'number', id: 'picketGap', label: 'Gap between pickets', unit: 'in', unitSpoken: 'inches', default: '0', rule: 'nonneg', max: 12, hint: '0 for a privacy fence.' },
    {
      kind: 'select',
      id: 'wood',
      label: 'Picket wood (sets the price range)',
      default: 'pine',
      options: [
        { value: 'pine', label: 'Pine, $2 to $3 per 6 ft picket' },
        { value: 'cedar', label: 'Cedar, $2 to $4' },
        { value: 'spruce', label: 'Spruce, $3 to $4' },
        { value: 'redwood', label: 'Redwood, $5 to $10' },
      ],
    },
    {
      kind: 'select',
      id: 'post',
      label: 'Post size',
      default: '4x4',
      options: [
        { value: '4x4', label: '4x4 (3.5 x 3.5 in)' },
        { value: '6x6', label: '6x6 (5.5 x 5.5 in)' },
      ],
    },
    { kind: 'number', id: 'dia', label: 'Post hole diameter', unit: 'in', unitSpoken: 'inches', default: '10', rule: 'positive', max: 36, hint: 'About 3 times the post width.' },
    { kind: 'number', id: 'depth', label: 'Post hole depth', unit: 'in', unitSpoken: 'inches', default: '30', rule: 'positive', max: 96, hint: 'Below your frost line. 6 in of it is gravel.' },
    { kind: 'number', id: 'postPrice', label: 'Price per post', prefix: '$', default: '15', rule: 'nonneg', max: 1000, hint: 'Example price. Enter your store’s.' },
    { kind: 'number', id: 'railPrice', label: 'Price per rail', prefix: '$', default: '6', rule: 'nonneg', max: 500, hint: 'Example price for an 8 ft 2x4.' },
    { kind: 'number', id: 'panelPrice', label: 'Price per panel (panels only)', prefix: '$', default: '75', rule: 'nonneg', max: 2000, hint: 'Example price. Enter your store’s.' },
    { kind: 'number', id: 'bagPrice', label: 'Price per 50 lb bag of fast-set', prefix: '$', default: '7', rule: 'nonneg', max: 100, hint: 'Example price. Enter your store’s.' },
  ],
  compute: (v) => {
    const rows = v.runs as Record<string, number | string>[];
    const style = v.style as 'pickets' | 'panels';
    const r = fence({
      runs: rows.map((x) => ({ lengthFt: n(x.length), gates: n(x.gates) })),
      gateWidthFt: n(v.gateWidth),
      layout: v.layout as 'open' | 'closed',
      postSpacingFt: n(v.spacing),
      style,
      railsPerBay: n(v.rails),
      picketWidthIn: n(v.picketWidth),
      picketGapIn: n(v.picketGap),
      wastePct: 5,
      post: v.post as PostSize,
      holeDiameterIn: n(v.dia),
      holeDepthIn: n(v.depth),
    });
    if (!r.ok) return { error: r.error, field: r.field };

    const picket = PICKET_PRICE[v.wood as PicketWood];
    const posts = costRange(r.posts, n(v.postPrice), n(v.postPrice));
    const bags = costRange(r.concreteBags50, n(v.bagPrice), n(v.bagPrice));
    const infill =
      style === 'pickets'
        ? sumRanges(costRange(r.pickets, picket.low, picket.high), costRange(r.rails, n(v.railPrice), n(v.railPrice)))
        : costRange(r.panels, n(v.panelPrice), n(v.panelPrice));
    const material = sumRanges(posts, bags, infill);
    const installed = sumRanges(
      costRange(r.fencedFt, FENCE_INSTALLED_PER_LF.low, FENCE_INSTALLED_PER_LF.high),
      costRange(r.gates, WALK_GATE_INSTALLED.low, WALK_GATE_INSTALLED.high),
    );

    const stats =
      style === 'pickets'
        ? [
            { label: 'Pickets', value: fmt(r.pickets), sub: '5% spare included' },
            { label: 'Rails', value: fmt(r.rails), sub: `${fmt(r.bays)} bays x ${fmt(n(v.rails))}` },
          ]
        : [{ label: 'Panels', value: fmt(r.panels), sub: `one per bay, ${fmt(n(v.spacing))} ft max` }];

    return {
      hero: { label: 'Material cost', value: money(material) },
      stats: [
        { label: 'Posts', value: fmt(r.posts), sub: `${fmt(r.gates)} gate${r.gates === 1 ? '' : 's'}, corners shared` },
        ...stats,
        { label: '50 lb fast-set bags', value: fmt(r.concreteBags50), sub: `or ${fmt(r.concreteBags80)} bags of 80 lb mix` },
        { label: 'Fenced length', value: `${fmt(r.fencedFt, 1)} ft`, sub: `${fmt(r.totalRunFt, 1)} ft of runs less gates` },
        { label: 'Pro installed, wood', value: money(installed), sub: '$31–$50 per ft plus gates, 2026', highlight: true },
      ],
      summary: `You need ${fmt(r.posts)} posts${style === 'pickets' ? `, ${fmt(r.rails)} rails and ${fmt(r.pickets)} pickets` : ` and ${fmt(r.panels)} panels`}. Materials run about ${money(material)}. A crew would charge about ${money(installed)}.`,
      notes: [
        'Each gate sits between two posts. If a gate lands mid-bay, add one post.',
        `Concrete assumes ${FENCE_GRAVEL_IN} in of gravel in the bottom of each hole. Use 6x6 posts or deeper holes at gates.`,
        'Material cost leaves out gate hardware, post caps, nails and screws.',
      ],
    };
  },
};

export default config;
