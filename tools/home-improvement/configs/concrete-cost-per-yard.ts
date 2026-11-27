/**
 * Ready-mix cost per yard: yard price plus short-load, delivery and pump fees,
 * with a bagged-concrete comparison. Every price is a labeled user input.
 */
import { fmt, fmtMoney, fmtMoney0, fmtUpTo, fmtYd } from '@/lib/format';
import { MAX_CU_YD } from '@/lib/concrete';
import { readyMixCost, type ShortLoadMode } from '@/lib/math/concrete-extra';
import type { Parsed, SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

function inputs(v: Parsed, yards: number) {
  return {
    yardsNeeded: yards,
    pricePerYd: n(v.price),
    shortLoadMinYd: n(v.shortMin),
    shortLoadFee: n(v.shortFee),
    shortLoadMode: v.shortMode as ShortLoadMode,
    truckFee: n(v.truckFee),
    truckCapacityYd: n(v.truckCap),
    pumpFee: n(v.pump),
    bagPrice80: n(v.bagPrice),
  };
}

const config: SimpleConfig = {
  title: 'Concrete cost per yard',
  fields: [
    {
      kind: 'number',
      id: 'yards',
      label: 'Cubic yards you need',
      unit: 'yd³',
      unitSpoken: 'cubic yards',
      default: '4',
      rule: 'positive',
      hint: 'Waste included. It rounds up to the next quarter yard, the way plants sell it.',
    },
    {
      kind: 'number',
      id: 'price',
      label: 'Price per cubic yard',
      prefix: '$',
      default: '135',
      rule: 'nonneg',
      hint: "Your plant's quote for the mix you want. LawnStarter's September 2026 guide puts most US prices at $120 to $150.",
    },
    {
      kind: 'number',
      id: 'shortMin',
      label: 'Short-load minimum',
      unit: 'yd³',
      unitSpoken: 'cubic yards',
      default: '10',
      rule: 'nonneg',
      hint: 'Orders under this pay the short-load fee. Ask the plant. Enter 0 if it charges none.',
    },
    {
      kind: 'select',
      id: 'shortMode',
      label: 'How the short-load fee is charged',
      default: 'per-yard',
      options: [
        { value: 'per-yard', label: 'Per yard ordered' },
        { value: 'per-short-yard', label: 'Per yard under the minimum' },
        { value: 'flat', label: 'One flat fee per order' },
      ],
    },
    {
      kind: 'number',
      id: 'shortFee',
      label: 'Short-load fee',
      prefix: '$',
      default: '43',
      rule: 'nonneg',
      hint: 'LawnStarter (September 2026) reports about $43 a yard under a full load.',
    },
    {
      kind: 'number',
      id: 'truckFee',
      label: 'Delivery and fuel, per truck',
      prefix: '$',
      default: '60',
      rule: 'nonneg',
      hint: 'Enter 0 if your quote builds delivery into the yard price.',
    },
    {
      kind: 'number',
      id: 'truckCap',
      label: 'Yards per truck',
      unit: 'yd³',
      unitSpoken: 'cubic yards',
      default: '10',
      rule: 'positive',
      hint: 'A full load is usually about 10 yards. Ask the plant.',
    },
    {
      kind: 'number',
      id: 'pump',
      label: 'Pump fee (optional)',
      prefix: '$',
      default: '0',
      rule: 'nonneg',
      hint: "The pump company's total quote, if the chute can't reach your forms.",
    },
    {
      kind: 'number',
      id: 'bagPrice',
      label: 'Price per 80 lb bag',
      prefix: '$',
      default: '6.50',
      rule: 'nonneg',
      hint: "For the bagged comparison. Use your store's shelf price.",
    },
  ],
  compute: (v) => {
    const yards = n(v.yards);
    if (yards > MAX_CU_YD) {
      return { error: `That's over ${fmt(MAX_CU_YD)} cubic yards. Split it into separate pours.`, field: 'yards' };
    }
    const r = readyMixCost(inputs(v, yards));
    const min = n(v.shortMin);

    const stats = [
      { label: 'Cost per yard, all in', value: fmtMoney(r.perYard), sub: `on ${fmtYd(r.yardsOrdered)} yd³ ordered`, highlight: true },
      { label: 'Concrete', value: fmtMoney0(r.concrete), sub: `${fmtYd(r.yardsOrdered)} yd³ at ${fmtMoney(n(v.price))}` },
      {
        label: 'Short-load fee',
        value: fmtMoney0(r.shortLoad),
        sub: r.isShortLoad ? `under the ${fmtUpTo(min)} yd³ minimum` : 'none at this size',
      },
      { label: 'Delivery and fuel', value: fmtMoney0(r.delivery), sub: `${fmt(r.trucks)} truck${r.trucks === 1 ? '' : 's'}` },
      ...(r.pump > 0 ? [{ label: 'Pump', value: fmtMoney0(r.pump), sub: 'your quote' }] : []),
      { label: '80 lb bags instead', value: `${fmt(r.bags80)} bags`, sub: `${fmtMoney0(r.bagCost)} at ${fmtMoney(n(v.bagPrice))} a bag` },
    ];

    const lead = `${fmtYd(r.yardsOrdered)} yards delivered comes to ${fmtMoney0(r.total)}, or ${fmtMoney(r.perYard)} a yard.`;
    const verdict =
      r.readyMixSaves >= 0
        ? ` That beats ${fmt(r.bags80)} bags of 80 lb mix by ${fmtMoney0(r.readyMixSaves)}.`
        : ` Bags win here: ${fmt(r.bags80)} bags of 80 lb mix cost ${fmtMoney0(-r.readyMixSaves)} less.`;
    const shortNote = r.isShortLoad && r.shortLoad > 0 ? ` The short-load fee is ${fmtMoney0(r.shortLoad)} of that.` : '';

    // Order-size table: whole yards from 1 up past the short-load line.
    const top = Math.min(40, Math.max(12, Math.ceil(min) + 2));
    const rows: string[][] = [];
    for (let y = 1; y <= top; y++) {
      const t = readyMixCost(inputs(v, y));
      rows.push([fmt(y), fmtMoney0(t.shortLoad), fmtMoney0(t.total), fmtMoney(t.perYard), fmtMoney0(t.bagCost)]);
    }

    return {
      hero: { label: 'Delivered cost', value: fmtMoney0(r.total) },
      stats,
      summary: lead + verdict + shortNote,
      notes: [
        'Every price here is an input. Get the plant’s quote in writing, with its short-load rule and free unloading time.',
        'Standby time past the free unloading window bills extra. Fixr (January 2025) cites about $75 an hour.',
      ],
      table: {
        caption: 'Cost by order size',
        columns: ['Yards', 'Short-load fee', 'Delivered total', 'Per yard', '80 lb bags instead'],
        rows,
      },
    };
  },
};

export default config;
