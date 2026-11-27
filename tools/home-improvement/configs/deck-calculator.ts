/**
 * Deck takeoff: deck boards by board width and gap, joists at 12/16/24 in on
 * center, beams and posts, screws or hidden clips, and a decking cost range.
 */
import { fmt, fmtMoney0 } from '@/lib/format';
import {
  DECK_INSTALLED_AVG_PER_SQ_FT,
  DECKING_PER_SQ_FT,
  MAX_JOIST_SPACING_IN,
  costRange,
  deck,
  type DeckMaterial,
} from '@/lib/math/home-improvement';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const MATERIAL_LABEL: Record<DeckMaterial, string> = {
  pt54: 'pressure-treated 5/4',
  pt2x6: 'pressure-treated 2x6',
  cedar: 'cedar',
  composite: 'composite',
  pvc: 'PVC',
};

const config: SimpleConfig = {
  title: 'Deck materials',
  fields: [
    {
      kind: 'number',
      id: 'length',
      label: 'Deck length along the house',
      unit: 'ft',
      unitSpoken: 'feet',
      default: '16',
      rule: 'positive',
      max: 200,
      hint: 'Deck boards run this way.',
    },
    {
      kind: 'number',
      id: 'depth',
      label: 'Deck depth out from the house',
      unit: 'ft',
      unitSpoken: 'feet',
      default: '12',
      rule: 'positive',
      max: 100,
      hint: 'Joists run this way.',
    },
    {
      kind: 'select',
      id: 'material',
      label: 'Decking material',
      default: 'composite',
      options: [
        { value: 'pt54', label: 'Pressure-treated 5/4 x 6' },
        { value: 'pt2x6', label: 'Pressure-treated 2 x 6' },
        { value: 'cedar', label: 'Cedar 5/4 x 6' },
        { value: 'composite', label: 'Composite' },
        { value: 'pvc', label: 'PVC' },
      ],
    },
    {
      kind: 'number',
      id: 'boardWidth',
      label: 'Board width (actual)',
      unit: 'in',
      unitSpoken: 'inches',
      default: '5.5',
      rule: 'positive',
      max: 12,
      hint: 'A nominal 6 in board is 5.5 in wide.',
    },
    {
      kind: 'number',
      id: 'gap',
      label: 'Gap between boards',
      unit: 'in',
      unitSpoken: 'inches',
      default: '0.1875',
      rule: 'nonneg',
      max: 1,
      hint: '0.1875 is 3/16 in, Trex’s side gap. Hidden clips set their own gap.',
    },
    {
      kind: 'select',
      id: 'boardLength',
      label: 'Board length you’ll buy',
      default: '16',
      options: [
        { value: '12', label: '12 ft' },
        { value: '16', label: '16 ft' },
        { value: '20', label: '20 ft' },
      ],
    },
    {
      kind: 'select',
      id: 'spacing',
      label: 'Joist spacing',
      default: '16',
      options: [
        { value: '12', label: '12 in on center' },
        { value: '16', label: '16 in on center' },
        { value: '24', label: '24 in on center' },
      ],
    },
    {
      kind: 'select',
      id: 'attachment',
      label: 'Support',
      default: 'ledger',
      options: [
        { value: 'ledger', label: 'Ledger on the house, one beam' },
        { value: 'freestanding', label: 'Freestanding, two beams' },
      ],
    },
    {
      kind: 'number',
      id: 'postSpacing',
      label: 'Max post spacing along a beam',
      unit: 'ft',
      unitSpoken: 'feet',
      default: '8',
      rule: 'positive',
      max: 20,
      hint: 'Your beam size sets this. Check IRC Table R507.5 or your plans.',
    },
    {
      kind: 'select',
      id: 'fastener',
      label: 'Fasteners',
      default: 'screws',
      options: [
        { value: 'screws', label: 'Face screws, 2 per joist' },
        { value: 'hidden', label: 'Hidden clips, 1 per joist' },
      ],
    },
    {
      kind: 'select',
      id: 'waste',
      label: 'Waste for cuts',
      default: '10',
      options: [
        { value: '5', label: '5% (boards match the deck length)' },
        { value: '10', label: '10% (standard)' },
        { value: '15', label: '15% (picture frame or angles)' },
      ],
    },
    {
      kind: 'number',
      id: 'boardPrice',
      label: 'Your price per deck board (optional)',
      prefix: '$',
      default: '',
      rule: 'nonneg',
      optionalAs: 0,
      max: 1000,
      hint: 'Leave blank to use typical 2026 prices for the material.',
    },
  ],
  compute: (v) => {
    const material = v.material as DeckMaterial;
    const spacing = n(v.spacing);
    const limit = MAX_JOIST_SPACING_IN[material];
    if (limit.code && spacing > limit.maxIn) {
      return {
        error: `${MATERIAL_LABEL[material][0].toUpperCase()}${MATERIAL_LABEL[material].slice(1)} decking needs joists ${limit.maxIn} in on center or closer (IRC Table R507.7).`,
        field: 'spacing',
      };
    }
    const r = deck({
      lengthFt: n(v.length),
      depthFt: n(v.depth),
      boardWidthIn: n(v.boardWidth),
      gapIn: n(v.gap),
      boardLengthFt: n(v.boardLength),
      joistSpacingIn: spacing,
      attachment: v.attachment as 'ledger' | 'freestanding',
      postSpacingFt: n(v.postSpacing),
      fastener: v.fastener as 'screws' | 'hidden',
      wastePct: n(v.waste),
    });

    const boardPrice = n(v.boardPrice);
    const range = DECKING_PER_SQ_FT[material];
    const cost = boardPrice > 0 ? costRange(r.boards, boardPrice, boardPrice) : costRange(r.area, range.low, range.high);
    const costValue = cost.low === cost.high ? fmtMoney0(cost.low) : `${fmtMoney0(cost.low)}–${fmtMoney0(cost.high)}`;
    const fastenerLabel = v.fastener === 'screws' ? 'Deck screws' : 'Hidden clips';

    const notes = [
      `Joist span is about ${fmt(r.joistLengthFt, 1)} ft. Check it against IRC Table R507.6 for your lumber size, species and spacing.`,
      `Buy ${fmt(r.bandLf)} lin ft of joist stock for the ${v.attachment === 'ledger' ? 'ledger and rim' : 'two rim'} boards.`,
    ];
    if (!limit.code && spacing > limit.maxIn) {
      notes.unshift(`Most ${MATERIAL_LABEL[material]} boards need joists 16 in on center or closer. Check your board’s install guide before you frame at ${spacing} in.`);
    }
    notes.push(`A pro-built deck averages about $${DECK_INSTALLED_AVG_PER_SQ_FT} per sq ft in 2026, or about ${fmtMoney0(r.area * DECK_INSTALLED_AVG_PER_SQ_FT)} here.`);

    return {
      hero: { label: 'Deck boards to buy', value: fmt(r.boards), unit: `${fmt(n(v.boardLength))} ft boards` },
      stats: [
        { label: 'Joists', value: fmt(r.joists), sub: `${fmt(r.joistLengthFt, 1)} ft long at ${fmt(spacing)} in on center` },
        { label: 'Beams', value: fmt(r.beams), sub: `${fmt(r.beamLengthFt, 1)} ft each` },
        { label: 'Posts', value: fmt(r.posts), sub: `${fmt(r.postsPerBeam)} per beam` },
        { label: fastenerLabel, value: fmt(r.fasteners), sub: `${fmt(r.rows)} board rows x ${fmt(r.joists)} joists, plus waste` },
        { label: 'Deck area', value: `${fmt(r.area)} sq ft`, sub: `${fmt(r.deckingLf)} lin ft of decking with waste` },
        { label: 'Decking cost', value: costValue, sub: boardPrice > 0 ? 'at your board price' : `${MATERIAL_LABEL[material]}, boards only, 2026` },
      ],
      summary: `Buy ${fmt(r.boards)} deck boards at ${fmt(n(v.boardLength))} ft, ${fmt(r.joists)} joists, ${fmt(r.beams)} beam${r.beams === 1 ? '' : 's'} and ${fmt(r.posts)} posts. Footings, hangers and railing are extra.`,
      notes,
    };
  },
};

export default config;
