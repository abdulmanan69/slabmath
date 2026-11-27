import { fmt, fmtMoney, fmtMoney0, fmtPct } from '@/lib/format';
import { DIESEL_US_WEEKLY } from '@/lib/data/trucking-2026';
import { costPerMile, quoteUp } from '@/lib/math/trucking';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const cents = (x: number) => `$${fmt(x, 3)}`;
const diesel = DIESEL_US_WEEKLY.value;

const config: SimpleConfig = {
  title: 'Trucking cost per mile',
  fields: [
    {
      kind: 'rows',
      id: 'fixed',
      label: 'Fixed costs per month',
      itemLabel: 'Fixed cost',
      hint: 'Bills you pay whether the wheels turn or not. Example numbers: replace them with yours.',
      minRows: 1,
      maxRows: 12,
      fields: [
        { kind: 'text', id: 'name', label: 'What it is', default: '', maxLength: 60 },
        { kind: 'number', id: 'amount', label: 'Per month', prefix: '$', default: '0', rule: 'nonneg' },
      ],
      default: [
        { name: 'Truck payment', amount: '2000' },
        { name: 'Trailer payment', amount: '600' },
        { name: 'Insurance', amount: '1200' },
        { name: 'Permits, IRP, IFTA, UCR, 2290 (monthly share)', amount: '200' },
        { name: 'ELD, phone, load boards', amount: '150' },
        { name: 'Parking and other', amount: '100' },
      ],
    },
    {
      kind: 'number',
      id: 'miles',
      label: 'Miles per month',
      unit: 'mi',
      unitSpoken: 'miles',
      default: '10000',
      rule: 'positive',
      max: 50000,
      hint: 'All miles, loaded and empty. Use a 3-month average from your logs.',
    },
    {
      kind: 'number',
      id: 'deadhead',
      label: 'Empty (deadhead) miles',
      unit: '%',
      unitSpoken: 'percent',
      default: '10',
      rule: 'nonneg',
      max: 90,
      hint: 'Share of all miles you run empty.',
    },
    { kind: 'number', id: 'mpg', label: 'Fuel economy', unit: 'MPG', unitSpoken: 'miles per gallon', default: '6.5', rule: 'positive', max: 20 },
    {
      kind: 'number',
      id: 'diesel',
      label: 'Diesel price',
      prefix: '$',
      unit: '/gal',
      unitSpoken: 'per gallon',
      default: String(diesel.pricePerGal),
      rule: 'positive',
      max: 20,
      hint: `EIA U.S. average for the week of ${diesel.weekLabel}. Enter what you pay after discounts.`,
    },
    {
      kind: 'number',
      id: 'maint',
      label: 'Maintenance and repairs per mile',
      prefix: '$',
      unit: '/mi',
      unitSpoken: 'per mile',
      default: '0.20',
      rule: 'nonneg',
      max: 5,
      hint: 'Example. Divide last year’s shop bills by last year’s miles.',
    },
    { kind: 'number', id: 'tires', label: 'Tires per mile', prefix: '$', unit: '/mi', unitSpoken: 'per mile', default: '0.04', rule: 'nonneg', max: 2, hint: 'Example. Set cost of tires divided by the miles they last.' },
    { kind: 'number', id: 'tolls', label: 'Tolls and scales per month', prefix: '$', default: '200', rule: 'nonneg' },
    {
      kind: 'number',
      id: 'driverPay',
      label: 'Hired driver pay per mile',
      prefix: '$',
      unit: '/mi',
      unitSpoken: 'per mile',
      default: '0',
      rule: 'nonneg',
      max: 5,
      hint: 'Leave 0 if you drive the truck yourself.',
    },
    {
      kind: 'number',
      id: 'ownerPay',
      label: 'Your own pay per month',
      prefix: '$',
      default: '5000',
      rule: 'nonneg',
      hint: 'What you need to take home. Enter 0 to see the truck’s cost before you get paid.',
    },
    {
      kind: 'number',
      id: 'margin',
      label: 'Profit margin you want',
      unit: '%',
      unitSpoken: 'percent',
      default: '15',
      rule: 'nonneg',
      max: 90,
      hint: 'Profit left after every cost and your pay, as a share of revenue.',
    },
  ],
  compute: (v) => {
    const rows = v.fixed as Record<string, number | string>[];
    const fixedMonthly = rows.reduce((s, r) => s + n(r.amount), 0);
    const r = costPerMile({
      fixedMonthly,
      milesPerMonth: n(v.miles),
      deadheadPct: n(v.deadhead),
      mpg: n(v.mpg),
      dieselPrice: n(v.diesel),
      maintPerMile: n(v.maint),
      tiresPerMile: n(v.tires),
      tollsMonthly: n(v.tolls),
      driverPayPerMile: n(v.driverPay),
      ownerPayMonthly: n(v.ownerPay),
      marginPct: n(v.margin),
    });
    const miles = n(v.miles);
    const line = (label: string, perMile: number): string[] => [
      label,
      fmtMoney(perMile * miles),
      cents(perMile),
      fmtPct((perMile / r.costPerMile) * 100, 1),
    ];
    const table = [
      ...rows.map((row, i) => line(String(row.name).trim() || `Fixed cost ${i + 1}`, n(row.amount) / miles)),
      line('Fuel', r.fuelPerMile),
      line('Maintenance and repairs', r.maintPerMile),
      line('Tires', r.tiresPerMile),
      line('Tolls and scales', r.tollsPerMile),
      ...(r.driverPayPerMile > 0 ? [line('Hired driver pay', r.driverPayPerMile)] : []),
      ...(r.ownerPayPerMile > 0 ? [line('Your pay', r.ownerPayPerMile)] : []),
      [`Total`, fmtMoney(r.monthlyCost), cents(r.costPerMile), '100%'],
    ];

    const notes = [
      `Break-even and target are per loaded mile, because brokers pay on loaded miles. ${fmtPct(n(v.deadhead), 1)} empty means ${fmt(r.loadedMiles)} paid miles a month.`,
      'Quoted rates round up to the next cent.',
    ];
    if (r.ownerPayPerMile === 0 && r.driverPayPerMile === 0) {
      notes.push('Nobody is getting paid in these numbers. Add your pay or a driver rate before you quote off them.');
    }

    return {
      hero: { label: 'Cost per mile, all miles', value: fmtMoney(r.costPerMile), unit: 'per mile' },
      stats: [
        { label: 'Break-even per loaded mile', value: fmtMoney(r.breakEvenQuote), sub: 'covers every cost and your pay', highlight: true },
        { label: `Target rate at ${fmtPct(n(v.margin), 1)} margin`, value: fmtMoney(r.targetQuote), sub: 'per loaded mile', highlight: true },
        { label: 'Break-even before your pay', value: fmtMoney(quoteUp(r.breakEvenLoadedBeforePay)), sub: 'per loaded mile, keeps the truck running' },
        { label: 'Fixed cost per mile', value: cents(r.fixedPerMile), sub: `${fmtMoney0(fixedMonthly)} a month` },
        { label: 'Fuel per mile', value: cents(r.fuelPerMile), sub: `${fmtMoney0(r.monthlyFuel)} a month` },
        { label: 'Monthly cost', value: fmtMoney0(r.monthlyCost), sub: `profit ${fmtMoney0(r.monthlyProfitAtTarget)} at the target rate` },
      ],
      summary:
        n(v.deadhead) > 0
          ? `Your truck costs ${fmtMoney(r.costPerMile)} for every mile it turns. With ${fmtPct(n(v.deadhead), 1)} of miles empty, don't haul under ${fmtMoney(r.breakEvenQuote)} a loaded mile. Quote ${fmtMoney(r.targetQuote)} to hit your margin.`
          : `Your truck costs ${fmtMoney(r.costPerMile)} for every mile it turns. Don't haul under ${fmtMoney(r.breakEvenQuote)} a mile. Quote ${fmtMoney(r.targetQuote)} to hit your margin.`,
      table: { caption: 'Cost breakdown', columns: ['Cost', 'Per month', 'Per mile', 'Share'], rows: table },
      notes,
    };
  },
};

export default config;
