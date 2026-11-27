/**
 * Concrete for round form tubes (Sonotube-style piers): cubic feet, yards
 * and 80/60/50 lb bags from diameter, fill height and tube count.
 */
import { fmt, fmtUpTo, fmtYd } from '@/lib/format';
import { BAG_ROUTE_MAX_YD, MAX_CU_YD } from '@/lib/concrete';
import { formTubes } from '@/lib/math/concrete-extra';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: 'Concrete for form tubes',
  fields: [
    {
      kind: 'number',
      id: 'dia',
      label: 'Tube diameter',
      unit: 'in',
      unitSpoken: 'inches',
      default: '10',
      rule: 'positive',
      max: 72,
      hint: 'The size printed on the tube.',
    },
    {
      kind: 'number',
      id: 'height',
      label: 'Fill height per tube',
      unit: 'in',
      unitSpoken: 'inches',
      default: '48',
      rule: 'positive',
      hint: 'Depth in the ground plus the part above grade.',
    },
    { kind: 'number', id: 'count', label: 'Number of tubes', default: '4', rule: 'int-positive', max: 500 },
    {
      kind: 'select',
      id: 'waste',
      label: 'Waste factor',
      default: '5',
      options: [
        { value: '0', label: '0%' },
        { value: '5', label: '5%' },
        { value: '10', label: '10% (flared or bell bottoms)' },
        { value: '15', label: '15%' },
      ],
    },
  ],
  compute: (v) => {
    const r = formTubes({ diameterIn: n(v.dia), heightIn: n(v.height), count: n(v.count), wastePct: n(v.waste) });
    if (r.cuYd > MAX_CU_YD) return { error: `That's over ${fmt(MAX_CU_YD)} cubic yards. Split it into separate pours.`, field: 'count' };
    const count = n(v.count);
    return {
      hero: { label: '80 lb bags', value: fmt(r.b80), unit: 'bags' },
      stats: [
        { label: '60 lb bags', value: fmt(r.b60), sub: '0.45 cu ft each' },
        { label: '50 lb bags', value: fmt(r.b50), sub: '0.375 cu ft each' },
        { label: 'Volume', value: `${fmt(r.cuFt, 2)} cu ft`, sub: `${fmtYd(r.cuYd)} yd³ with waste` },
        { label: 'Per tube', value: `${fmt(r.perTubeCuFt, 2)} cu ft`, sub: `about ${fmtUpTo(r.b80PerTube, 1)} bags of 80 lb` },
        { label: 'Ready-mix order', value: `${fmtYd(r.cuYdOrder)} yd³`, sub: 'if you call a truck' },
      ],
      summary:
        r.cuYd < BAG_ROUTE_MAX_YD
          ? `Buy ${fmt(r.b80)} bags of 80 lb mix for ${fmt(count)} tube${count === 1 ? '' : 's'}. That's ${fmt(r.bagWeightLb)} lb to haul, so bring help.`
          : `That's ${fmtYd(r.cuYd)} yards, or ${fmt(r.b80)} bags of 80 lb mix. Price a short load of ready-mix before you mix that by hand.`,
      notes: ['Bag counts are for the whole job, rounded up. Mix one tube at a time and keep a spare bag open.'],
    };
  },
};

export default config;
