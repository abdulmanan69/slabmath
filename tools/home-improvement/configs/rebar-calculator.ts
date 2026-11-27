/**
 * Rebar grid for a rectangular slab: bars each way, lap splices on runs
 * longer than a 10 ft stick, sticks to buy and weight by bar size.
 */
import { fmt, fmtUpTo } from '@/lib/format';
import { REBAR_STICK_FT } from '@/lib/concrete';
import { REBAR_SIZES, rebarGrid, type GridSpacing, type RebarSize } from '@/lib/math/concrete-extra';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: 'Rebar for a slab',
  fields: [
    { kind: 'number', id: 'length', label: 'Slab length', unit: 'ft', unitSpoken: 'feet', default: '20', rule: 'positive', max: 1000 },
    { kind: 'number', id: 'width', label: 'Slab width', unit: 'ft', unitSpoken: 'feet', default: '12', rule: 'positive', max: 1000 },
    {
      kind: 'select',
      id: 'spacing',
      label: 'Grid spacing',
      default: '18',
      options: [
        { value: '12', label: '12 in on center' },
        { value: '18', label: '18 in on center' },
        { value: '24', label: '24 in on center' },
      ],
    },
    {
      kind: 'select',
      id: 'size',
      label: 'Bar size',
      default: '4',
      options: [
        { value: '3', label: '#3 (3/8 in), 0.376 lb/ft' },
        { value: '4', label: '#4 (1/2 in), 0.668 lb/ft' },
        { value: '5', label: '#5 (5/8 in), 1.043 lb/ft' },
      ],
    },
    {
      kind: 'number',
      id: 'lap',
      label: 'Lap splice length',
      unit: 'bar diameters',
      unitSpoken: 'bar diameters',
      default: '40',
      rule: 'positive',
      max: 100,
      hint: 'Your plans or code set this. Ohio’s IRC-based wall table works out to 40 for Grade 40 bar and 60 for Grade 60.',
    },
  ],
  compute: (v) => {
    const size = v.size as RebarSize;
    const bar = REBAR_SIZES[size];
    const L = n(v.length);
    const W = n(v.width);
    const r = rebarGrid({ lengthFt: L, widthFt: W, spacingIn: n(v.spacing) as GridSpacing, size, lapDiameters: n(v.lap) });
    if (!r.ok) return { error: r.error, field: 'lap' };

    return {
      hero: { label: `${REBAR_STICK_FT} ft sticks to buy`, value: fmt(r.sticks), unit: 'sticks' },
      stats: [
        { label: 'Linear feet', value: `${fmt(r.totalFt)} ft`, sub: `${fmt(r.gridFt)} ft of grid + ${fmt(r.lapFtTotal)} ft of laps`, highlight: true },
        { label: 'Weight', value: `${fmt(r.weightLb)} lb`, sub: `${bar.label} at ${bar.lbPerFt} lb/ft` },
        {
          label: 'Bars each way',
          value: `${fmt(r.barsAcrossLength)} + ${fmt(r.barsAcrossWidth)}`,
          sub: `${fmt(r.barsAcrossLength)} at ${fmtUpTo(W, 2)} ft, ${fmt(r.barsAcrossWidth)} at ${fmtUpTo(L, 2)} ft`,
        },
        { label: 'Lap splices', value: fmt(r.splices), sub: `${fmtUpTo(r.lapIn, 1)} in overlap each` },
        { label: 'Grid intersections', value: fmt(r.intersections), sub: 'one tie each if you tie them all' },
      ],
      summary: `Buy ${fmt(r.sticks)} sticks of ${bar.label} rebar, ${fmt(r.totalFt)} linear feet with laps. Add a stick or two for cutting waste.`,
      notes: [
        'Bars run edge to edge. Cut them a few inches short of the forms so the steel keeps its concrete cover.',
        'The stick count assumes you use offcuts on other runs.',
      ],
    };
  },
};

export default config;
