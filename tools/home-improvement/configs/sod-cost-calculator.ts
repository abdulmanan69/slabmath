/**
 * Sod cost: sod with waste, pallets, delivery, optional pro labor and ground
 * prep, as a low/high total and a cost per square foot of lawn.
 * Quantity-only math lives in sod-calculator; this one prices the job.
 */
import { fmt, fmtMoney, fmtMoney0 } from '@/lib/format';
import { SOD_DELIVERY, sodCost, type Grass, type SodPrep } from '@/lib/math/home-improvement';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const money = (r: { low: number; high: number }) =>
  Math.round(r.low) === Math.round(r.high) ? fmtMoney0(r.low) : `${fmtMoney0(r.low)}–${fmtMoney0(r.high)}`;

const config: SimpleConfig = {
  title: 'Sod cost',
  fields: [
    { kind: 'number', id: 'area', label: 'Lawn area', unit: 'sq ft', unitSpoken: 'square feet', default: '1000', rule: 'positive', max: 1000000, hint: 'Length times width. Add up odd shapes in rectangles.' },
    {
      kind: 'select',
      id: 'grass',
      label: 'Grass type',
      default: 'fescue',
      options: [
        { value: 'bahia', label: 'Bahia, $0.20–$0.33 per sq ft' },
        { value: 'rye', label: 'Ryegrass, $0.28–$0.58' },
        { value: 'bluegrass', label: 'Kentucky bluegrass, $0.29–$0.43' },
        { value: 'fescue', label: 'Fescue, $0.32–$0.67' },
        { value: 'staugustine', label: 'St. Augustine, $0.41–$0.86' },
        { value: 'bermuda', label: 'Bermuda, $0.44–$0.83' },
        { value: 'zoysia', label: 'Zoysia, $0.47–$0.72' },
        { value: 'bentgrass', label: 'Bentgrass, $0.53–$0.66' },
        { value: 'centipede', label: 'Centipede, $0.78–$0.85' },
      ],
      hint: 'Sod only, before delivery and labor. 2026 prices.',
    },
    {
      kind: 'select',
      id: 'waste',
      label: 'Extra for cuts',
      default: '5',
      options: [
        { value: '5', label: '5% (simple rectangle)' },
        { value: '10', label: '10% (curves, beds, trees)' },
        { value: '15', label: '15% (lots of edges)' },
      ],
    },
    { kind: 'number', id: 'pallet', label: 'Square feet per pallet', unit: 'sq ft', unitSpoken: 'square feet', default: '450', rule: 'positive', max: 2000, hint: 'Ask the farm. 450 to 500 is common.' },
    {
      kind: 'select',
      id: 'buyBy',
      label: 'How the farm sells it',
      default: 'sqft',
      options: [
        { value: 'sqft', label: 'By the square foot' },
        { value: 'pallet', label: 'Whole pallets only' },
      ],
    },
    {
      kind: 'number',
      id: 'quote',
      label: 'Your sod quote per sq ft (optional)',
      prefix: '$',
      default: '',
      rule: 'nonneg',
      optionalAs: 0,
      max: 20,
      hint: 'Leave blank to use the grass type’s range. Pallet price ÷ sq ft per pallet.',
    },
    {
      kind: 'number',
      id: 'delivery',
      label: 'Delivery fee (optional)',
      prefix: '$',
      default: '',
      rule: 'nonneg',
      // Blank means "not quoted yet": compute uses the typical range instead.
      optionalAs: -1,
      max: 5000,
      hint: 'Leave blank for the typical $65 to $230. Enter 0 if you haul it.',
    },
    {
      kind: 'select',
      id: 'labor',
      label: 'Who lays it',
      default: 'pro',
      options: [
        { value: 'pro', label: 'A crew ($0.55–$1.00 per sq ft)' },
        { value: 'diy', label: 'You do' },
      ],
    },
    {
      kind: 'select',
      id: 'prep',
      label: 'Ground prep by a crew',
      default: 'none',
      options: [
        { value: 'none', label: 'None, soil is ready' },
        { value: 'till', label: 'Till and grade ($0.90–$2.00 per sq ft)' },
        { value: 'remove', label: 'Remove old lawn ($0.88–$1.84 per sq ft)' },
        { value: 'both', label: 'Remove old lawn, then till and grade' },
      ],
    },
  ],
  compute: (v) => {
    const r = sodCost({
      areaSqFt: n(v.area),
      wastePct: n(v.waste),
      palletSqFt: n(v.pallet),
      grass: v.grass as Grass,
      buyBy: v.buyBy as 'sqft' | 'pallet',
      quotePerSqFt: n(v.quote),
      deliveryFee: n(v.delivery),
      labor: v.labor as 'diy' | 'pro',
      prep: v.prep as SodPrep,
    });
    const perSqFt =
      Math.abs(r.perSqFt.low - r.perSqFt.high) < 0.005 ? fmtMoney(r.perSqFt.low) : `${fmtMoney(r.perSqFt.low)}–${fmtMoney(r.perSqFt.high)}`;
    const notes = [
      `Order ${fmt(r.orderSqFt)} sq ft. Lay it the day it arrives.`,
      'Prices leave out topsoil, starter fertilizer and sprinkler changes.',
    ];
    if (n(v.delivery) < 0) notes.unshift(`Delivery uses the typical $${SOD_DELIVERY.low} to $${SOD_DELIVERY.high}. Enter your quote to tighten the total.`);

    return {
      hero: { label: 'Total sod job', value: money(r.total) },
      stats: [
        { label: 'Cost per sq ft of lawn', value: perSqFt, sub: 'everything included', highlight: true },
        { label: 'Sod', value: money(r.sod), sub: `${fmt(r.billedSqFt)} sq ft billed` },
        { label: 'Pallets', value: fmt(r.pallets), sub: `at ${fmt(n(v.pallet))} sq ft each` },
        { label: 'Delivery', value: money(r.delivery), sub: n(v.delivery) === 0 ? 'you haul it' : 'one trip' },
        { label: 'Labor', value: money(r.labor), sub: v.labor === 'pro' ? 'crew lays the sod' : 'your weekend' },
        { label: 'Ground prep', value: money(r.prep), sub: v.prep === 'none' ? 'none picked' : 'priced on lawn area' },
      ],
      summary: `Sodding ${fmt(n(v.area))} sq ft runs about ${money(r.total)}, or ${perSqFt} per square foot. Sod is ${money(r.sod)} of that.`,
      notes,
    };
  },
};

export default config;
