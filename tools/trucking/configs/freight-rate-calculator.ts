import { fmt, fmtMoney, fmtPct } from '@/lib/format';
import { DIESEL_US_WEEKLY } from '@/lib/data/trucking-2026';
import { freightRate, fuelSurchargePerMile, quoteUp } from '@/lib/math/trucking';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const diesel = DIESEL_US_WEEKLY.value;
/** Default surcharge: this week's EIA price on a $1.25 peg at 6 MPG, to the cent. */
const DEFAULT_FSC = fuelSurchargePerMile(diesel.pricePerGal, 1.25, 6).toFixed(2);

const config: SimpleConfig = {
  title: 'Freight rate',
  fields: [
    { kind: 'number', id: 'loaded', label: 'Loaded miles', unit: 'mi', unitSpoken: 'miles', default: '500', rule: 'positive', max: 10000 },
    {
      kind: 'number',
      id: 'deadhead',
      label: 'Deadhead miles',
      unit: 'mi',
      unitSpoken: 'miles',
      default: '75',
      rule: 'nonneg',
      max: 10000,
      hint: 'Empty miles to the shipper, plus any empty run after delivery you won’t get paid for.',
    },
    {
      kind: 'number',
      id: 'rate',
      label: 'Rate per loaded mile',
      prefix: '$',
      unit: '/mi',
      unitSpoken: 'per mile',
      default: '2.50',
      rule: 'nonneg',
      max: 50,
      optionalAs: 0,
      hint: 'Linehaul before fuel. Leave blank if the offer is a flat rate.',
    },
    {
      kind: 'number',
      id: 'flat',
      label: 'Flat rate for the load',
      prefix: '$',
      default: '',
      rule: 'nonneg',
      optionalAs: 0,
      hint: 'Linehaul only. If you fill this in, it replaces the per-mile rate.',
    },
    {
      kind: 'number',
      id: 'fsc',
      label: 'Fuel surcharge per loaded mile',
      prefix: '$',
      unit: '/mi',
      unitSpoken: 'per mile',
      default: DEFAULT_FSC,
      rule: 'nonneg',
      max: 10,
      optionalAs: 0,
      hint: `Default: EIA diesel for ${diesel.weekLabel} on a $1.25 base at 6 MPG. Enter 0 if the rate is all-in.`,
    },
    { kind: 'number', id: 'stops', label: 'Extra stops', default: '1', rule: 'int-nonneg', max: 50 },
    { kind: 'number', id: 'stopPay', label: 'Pay per extra stop', prefix: '$', default: '75', rule: 'nonneg', hint: 'Example. Use the number on the rate confirmation.' },
    {
      kind: 'number',
      id: 'detHours',
      label: 'Detention hours billed',
      unit: 'hr',
      unitSpoken: 'hours',
      default: '2',
      rule: 'nonneg',
      max: 200,
      hint: 'Hours past the free time on the rate confirmation.',
    },
    { kind: 'number', id: 'detRate', label: 'Detention rate per hour', prefix: '$', default: '50', rule: 'nonneg', hint: 'Example. Use the number on the rate confirmation.' },
    {
      kind: 'number',
      id: 'reimb',
      label: 'Lumper and other reimbursements',
      prefix: '$',
      default: '0',
      rule: 'nonneg',
      hint: 'Money you pay out and get back. It goes on the invoice but isn’t profit.',
    },
    {
      kind: 'number',
      id: 'cpm',
      label: 'Your cost per mile',
      prefix: '$',
      unit: '/mi',
      unitSpoken: 'per mile',
      default: '2.06',
      rule: 'positive',
      max: 20,
      hint: 'All-in, your pay included, across all miles. Get it from the cost per mile calculator.',
    },
  ],
  compute: (v) => {
    if (n(v.rate) <= 0 && n(v.flat) <= 0) {
      return { error: 'Enter a rate per loaded mile or a flat rate for the load.', field: 'rate' };
    }
    const r = freightRate({
      loadedMiles: n(v.loaded),
      deadheadMiles: n(v.deadhead),
      ratePerMile: n(v.rate),
      flatRate: n(v.flat),
      fscPerMile: n(v.fsc),
      extraStops: n(v.stops),
      stopPay: n(v.stopPay),
      detentionHours: n(v.detHours),
      detentionRate: n(v.detRate),
      reimbursements: n(v.reimb),
      costPerMile: n(v.cpm),
    });

    const breakEvenQuote = quoteUp(r.breakEvenLinehaulPerMile);
    const notes = [
      `Profit uses your cost per mile on all ${fmt(r.totalMiles)} miles, empty ones included.`,
      'Get detention, stop pay and lumper terms on the rate confirmation before you load.',
    ];
    if (n(v.flat) > 0 && n(v.rate) > 0) notes.unshift(`The flat rate is used. It works out to ${fmtMoney(r.linehaulPerLoadedMile)} a loaded mile.`);
    if (n(v.reimb) > 0) notes.push(`${fmtMoney(n(v.reimb))} in reimbursements is on the invoice but left out of revenue and profit.`);

    const lossy = r.profit < 0;
    return {
      hero: { label: lossy ? 'Loss on this load' : 'Profit on this load', value: fmtMoney(r.profit) },
      stats: [
        { label: 'Revenue per all-in mile', value: fmtMoney(r.revenuePerAllInMile), sub: `vs your ${fmtMoney(n(v.cpm))} cost per mile`, highlight: true },
        { label: 'Revenue per loaded mile', value: fmtMoney(r.revenuePerLoadedMile), sub: 'linehaul, fuel and accessorials' },
        {
          label: 'Break-even linehaul',
          value: breakEvenQuote > 0 ? fmtMoney(breakEvenQuote) : '$0.00',
          sub: 'per loaded mile, with this fuel and accessorial pay',
        },
        { label: 'Margin', value: fmtPct(r.marginPct, 1), sub: `${fmtMoney(r.profitPerAllInMile)} per all-in mile` },
        { label: 'Revenue', value: fmtMoney(r.earned), sub: `invoice total ${fmtMoney(r.invoiceTotal)}` },
        { label: 'Cost to run it', value: fmtMoney(r.cost), sub: `${fmt(r.totalMiles)} miles, ${fmtPct(r.deadheadPct, 1)} empty` },
      ],
      summary: lossy
        ? `This load pays ${fmtMoney(r.revenuePerAllInMile)} per mile you drive and costs ${fmtMoney(n(v.cpm))}. Counter at ${fmtMoney(breakEvenQuote)} a loaded mile or better, or pass.`
        : `This load pays ${fmtMoney(r.revenuePerAllInMile)} for every mile you drive, empty miles included. At ${fmtMoney(n(v.cpm))} a mile to run, you keep ${fmtMoney(r.profit)}.`,
      table: {
        caption: 'Load breakdown',
        columns: ['Line', 'Amount'],
        rows: [
          ['Linehaul', fmtMoney(r.linehaul)],
          ['Fuel surcharge', fmtMoney(r.fuelSurcharge)],
          ['Extra stops', fmtMoney(r.stops)],
          ['Detention', fmtMoney(r.detention)],
          ['Revenue', fmtMoney(r.earned)],
          ['Reimbursements (pass-through)', fmtMoney(n(v.reimb))],
          ['Invoice total', fmtMoney(r.invoiceTotal)],
          [`Cost, ${fmt(r.totalMiles)} mi at ${fmtMoney(n(v.cpm))}`, `−${fmtMoney(r.cost)}`],
          [lossy ? 'Loss' : 'Profit', fmtMoney(r.profit)],
        ],
      },
      notes,
    };
  },
};

export default config;
