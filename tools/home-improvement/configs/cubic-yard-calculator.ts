/**
 * Cubic yards of any bulk material, rectangle or circle, with a tons
 * conversion from a user-entered weight per yard. Overrides the old
 * 'cubic-yard-calculator' entry in ../configs.ts.
 */
import { fmt, fmtUpTo, fmtYd } from '@/lib/format';
import { MAX_CU_YD } from '@/lib/concrete';
import { materialVolume, type AreaShape } from '@/lib/math/concrete-extra';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: 'Cubic yards',
  fields: [
    {
      kind: 'select',
      id: 'shape',
      label: 'Shape',
      default: 'rectangle',
      options: [
        { value: 'rectangle', label: 'Rectangle or square' },
        { value: 'circle', label: 'Circle' },
      ],
    },
    {
      kind: 'number',
      id: 'length',
      label: 'Length, or diameter for a circle',
      unit: 'ft',
      unitSpoken: 'feet',
      default: '12',
      rule: 'positive',
    },
    {
      kind: 'number',
      id: 'width',
      label: 'Width',
      unit: 'ft',
      unitSpoken: 'feet',
      default: '10',
      rule: 'positive',
      hint: 'Rectangle only. A circle ignores it.',
    },
    { kind: 'number', id: 'depth', label: 'Depth', default: '4', rule: 'positive', hint: 'Pick inches or feet in the next box.' },
    {
      kind: 'select',
      id: 'depthUnit',
      label: 'Depth is in',
      default: 'in',
      options: [
        { value: 'in', label: 'Inches' },
        { value: 'ft', label: 'Feet' },
      ],
    },
    {
      kind: 'select',
      id: 'extra',
      label: 'Extra for settling and waste',
      default: '5',
      options: [
        { value: '0', label: '0%' },
        { value: '5', label: '5%' },
        { value: '10', label: '10%' },
        { value: '15', label: '15%' },
      ],
    },
    {
      kind: 'number',
      id: 'density',
      label: 'Weight per cubic yard',
      unit: 'tons',
      unitSpoken: 'tons',
      default: '1.4',
      rule: 'positive',
      max: 5,
      hint: 'Ask your supplier. New Mexico’s mining office uses 1.42 tons for 3/4 to 2 in gravel, 1.45 for sand, 0.8 for topsoil.',
    },
  ],
  compute: (v) => {
    const shape = v.shape as AreaShape;
    const depthFt = v.depthUnit === 'ft' ? n(v.depth) : n(v.depth) / 12;
    const r = materialVolume({
      shape,
      lengthFt: n(v.length),
      widthFt: n(v.width),
      depthFt,
      extraPct: n(v.extra),
      tonsPerYd: n(v.density),
    });
    if (r.cuYd > MAX_CU_YD) {
      return { error: `That's over ${fmt(MAX_CU_YD)} cubic yards. Split the job and run each part.`, field: 'depth' };
    }
    const depthLabel = v.depthUnit === 'ft' ? `${fmtUpTo(n(v.depth))} ft` : `${fmtUpTo(n(v.depth))} in`;
    return {
      hero: { label: 'Cubic yards to order', value: fmtYd(r.cuYdOrder), unit: 'yd³' },
      stats: [
        { label: 'Tons to order', value: fmtUpTo(r.tonsOrder, 1), sub: `${fmt(r.tons, 2)} tons exact at ${fmtUpTo(n(v.density), 2)} t/yd³` },
        { label: 'Volume', value: `${fmt(r.cuFt, 1)} cu ft`, sub: `${fmtYd(r.cuYd)} yd³ with extra` },
        { label: 'Area', value: `${fmt(r.area, 1)} sq ft`, sub: `${shape === 'circle' ? 'circle' : 'rectangle'}, ${depthLabel} deep` },
        { label: '2 cu ft bags', value: fmt(r.bags2), sub: 'if you buy it bagged' },
      ],
      summary: `Order ${fmtYd(r.cuYdOrder)} cubic yards. If your yard sells by weight, that's about ${fmt(r.tons, 2)} tons.`,
      notes: [
        'Weight per yard swings with moisture and stone size. Use the number your supplier quotes.',
        'Bulk yards are loose volume. Gravel and soil pack down, so use 10% extra if you will compact it.',
      ],
    };
  },
};

export default config;
