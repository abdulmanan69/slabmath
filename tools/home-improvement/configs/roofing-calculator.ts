/**
 * Roofing takeoff: roof area from footprint and pitch, squares, shingle bundles,
 * underlayment rolls, drip edge, starter and cap, with optional material cost.
 */
import { fmt, fmtMoney0 } from '@/lib/format';
import { MIN_SHINGLE_PITCH, ROOF_INSTALLED_PER_SQ_FT, roofing, type RoofShape } from '@/lib/math/home-improvement';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: 'Roofing materials',
  fields: [
    {
      kind: 'number',
      id: 'length',
      label: 'House length along the ridge',
      unit: 'ft',
      unitSpoken: 'feet',
      default: '40',
      rule: 'positive',
      max: 500,
      hint: 'Measure the footprint and add the overhang on both ends.',
    },
    {
      kind: 'number',
      id: 'width',
      label: 'House width, eave to eave',
      unit: 'ft',
      unitSpoken: 'feet',
      default: '30',
      rule: 'positive',
      max: 500,
      hint: 'Include the overhang on both sides.',
    },
    {
      kind: 'number',
      id: 'pitch',
      label: 'Roof pitch (rise per 12 in)',
      unit: 'in',
      unitSpoken: 'inches of rise',
      default: '6',
      rule: 'positive',
      max: 24,
      hint: '4 to 8 is common. A 6 means 6 in of rise per 12 in of run.',
    },
    {
      kind: 'select',
      id: 'shape',
      label: 'Roof shape',
      default: 'gable',
      options: [
        { value: 'gable', label: 'Gable (two slopes, ridge end to end)' },
        { value: 'hip', label: 'Hip (four slopes, eaves all around)' },
      ],
    },
    {
      kind: 'select',
      id: 'waste',
      label: 'Waste for cuts',
      default: '10',
      options: [
        { value: '5', label: '5% (plain gable, long runs)' },
        { value: '10', label: '10% (typical gable)' },
        { value: '15', label: '15% (hip roof or valleys)' },
        { value: '20', label: '20% (dormers, many hips and valleys)' },
      ],
    },
    {
      kind: 'select',
      id: 'bundles',
      label: 'Bundles per square',
      default: '3',
      options: [
        { value: '3', label: '3 (most 3-tab and architectural)' },
        { value: '4', label: '4 (some heavy designer shingles)' },
        { value: '5', label: '5 (some shake-look shingles)' },
      ],
      hint: 'Printed on the bundle wrapper.',
    },
    {
      kind: 'number',
      id: 'roll',
      label: 'Underlayment coverage per roll',
      unit: 'sq ft',
      unitSpoken: 'square feet',
      default: '1000',
      rule: 'positive',
      max: 5000,
      hint: 'Synthetic rolls are often 1,000 sq ft. Felt rolls cover far less. Check the label.',
    },
    {
      kind: 'number',
      id: 'starter',
      label: 'Starter strip per bundle',
      unit: 'lin ft',
      unitSpoken: 'linear feet',
      default: '123',
      rule: 'positive',
      max: 500,
      hint: 'IKO Leading Edge Plus is 123 lin ft. Read your brand’s bundle.',
    },
    {
      kind: 'number',
      id: 'cap',
      label: 'Hip and ridge cap per bundle',
      unit: 'lin ft',
      unitSpoken: 'linear feet',
      default: '20',
      rule: 'positive',
      max: 200,
      hint: 'Runs about 20 to 36 lin ft by brand.',
    },
    {
      kind: 'number',
      id: 'price',
      label: 'Price per shingle bundle (optional)',
      prefix: '$',
      default: '',
      rule: 'nonneg',
      optionalAs: 0,
      max: 1000,
      hint: 'Leave blank to skip material cost.',
    },
    {
      kind: 'number',
      id: 'rollPrice',
      label: 'Price per underlayment roll (optional)',
      prefix: '$',
      default: '',
      rule: 'nonneg',
      optionalAs: 0,
      max: 2000,
    },
  ],
  compute: (v) => {
    const pitch = n(v.pitch);
    if (pitch < MIN_SHINGLE_PITCH) {
      return {
        error: 'Asphalt shingles need a pitch of 2 in 12 or steeper. Below that, price a low-slope membrane roof instead.',
        field: 'pitch',
      };
    }
    const shape = v.shape as RoofShape;
    const r = roofing({
      lengthFt: n(v.length),
      widthFt: n(v.width),
      pitch,
      shape,
      wastePct: n(v.waste),
      bundlesPerSquare: n(v.bundles),
      underlaymentSqFtPerRoll: n(v.roll),
      starterLfPerBundle: n(v.starter),
      capLfPerBundle: n(v.cap),
    });

    const bundlePrice = n(v.price);
    const rollPrice = n(v.rollPrice);
    const material = r.bundles * bundlePrice + r.underlaymentRolls * rollPrice;
    const installedLow = r.area * ROOF_INSTALLED_PER_SQ_FT.low;
    const installedHigh = r.area * ROOF_INSTALLED_PER_SQ_FT.high;

    const stats = [
      { label: 'Roof area', value: `${fmt(r.area)} sq ft`, sub: `${fmt(r.squares, 1)} squares before waste` },
      { label: 'Squares with waste', value: fmt(r.squaresWithWaste, 1), sub: `${fmt(n(v.waste))}% added` },
      {
        label: 'Underlayment',
        value: `${fmt(r.underlaymentRolls)} roll${r.underlaymentRolls === 1 ? '' : 's'}`,
        sub: r.layers === 2 ? 'two layers below 4 in 12' : 'one layer',
      },
      { label: 'Drip edge', value: `${fmt(r.dripEdgePieces)} pieces`, sub: `${fmt(r.dripEdgeFt)} lin ft in 10 ft pieces` },
      { label: 'Starter strip', value: `${fmt(r.starterBundles)} bundle${r.starterBundles === 1 ? '' : 's'}`, sub: `${fmt(r.starterFt)} lin ft of eaves and rakes` },
      {
        label: 'Hip and ridge cap',
        value: `${fmt(r.capBundles)} bundle${r.capBundles === 1 ? '' : 's'}`,
        sub: `${fmt(r.capFt)} lin ft of ${r.hipsFt > 0 ? 'hips and ridge' : 'ridge'}`,
      },
    ];
    if (material > 0) {
      stats.push({
        label: 'Material cost',
        value: fmtMoney0(material),
        sub: rollPrice > 0 && bundlePrice > 0 ? 'shingles and underlayment' : bundlePrice > 0 ? 'shingles only' : 'underlayment only',
      });
    }
    stats.push({ label: 'Pro installed, typical', value: `${fmtMoney0(installedLow)}–${fmtMoney0(installedHigh)}`, sub: '$3.44 to $12 per sq ft, 2026' });

    const notes = [
      `Pitch factor ${fmt(r.pitchFactor, 3)}: each square foot of footprint is ${fmt(r.pitchFactor, 3)} sq ft of roof.`,
      'Add flashing, vents, pipe boots and nails separately. Strip shingles take at least 4 nails each.',
    ];
    if (r.layers === 2) notes.push('Between 2 in 12 and 4 in 12, code calls for two layers of underlayment, so the roll count is doubled.');

    return {
      hero: { label: 'Shingle bundles to buy', value: fmt(r.bundles), unit: 'bundles' },
      stats,
      summary: `Your roof is about ${fmt(r.area)} sq ft, or ${fmt(r.squares, 1)} squares. Buy ${fmt(r.bundles)} bundles of shingles and ${fmt(r.underlaymentRolls)} roll${r.underlaymentRolls === 1 ? '' : 's'} of underlayment.`,
      notes,
    };
  },
};

export default config;
