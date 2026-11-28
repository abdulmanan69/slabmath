import { fmtMoney, fmtMoney0, fmtPct, fmtUpTo } from '@/lib/format';
import { FILING_STATUS_OPTIONS, type FilingStatus } from '@/lib/math/tax-core';
import { gainsTax, matchLots, parseIsoDate, rewardsTax, type Lot, type Reward } from '@/lib/math/crypto-tax';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const DATE_HINT = 'Use YYYY-MM-DD, like 2026-02-01.';

const config: SimpleConfig = {
  title: 'Staking rewards tax',
  fields: [
    { kind: 'select', id: 'status', label: 'Filing status', default: 'single', options: FILING_STATUS_OPTIONS },
    {
      kind: 'number',
      id: 'other',
      label: 'Other income this year',
      prefix: '$',
      default: '70000',
      rule: 'nonneg',
      hint: 'Wages and other income before deductions. The 2026 standard deduction comes off for you.',
    },
    {
      kind: 'rows',
      id: 'rewards',
      label: 'Staking rewards received',
      itemLabel: 'Reward',
      fields: [
        { kind: 'text', id: 'date', label: 'Date received', default: '', maxLength: 10, hint: 'YYYY-MM-DD' },
        { kind: 'number', id: 'qty', label: 'Coins received', default: '', rule: 'positive' },
        { kind: 'number', id: 'fmv', label: 'Price per coin when received', prefix: '$', default: '', rule: 'nonneg' },
      ],
      default: [
        { date: '2026-02-01', qty: '0.8', fmv: '2400' },
        { date: '2026-05-01', qty: '0.7', fmv: '3100' },
        { date: '2026-08-01', qty: '0.6', fmv: '2800' },
      ],
      minRows: 1,
      maxRows: 30,
      hint: 'Group small daily rewards by month if you like. Use the price when the coins hit your wallet.',
    },
    { kind: 'text', id: 'sellDate', label: 'Sale date', default: '2026-12-15', maxLength: 10, hint: DATE_HINT },
    { kind: 'number', id: 'sellQty', label: 'Reward coins sold', default: '1.5', rule: 'nonneg', hint: 'Enter 0 if you have not sold any.' },
    { kind: 'number', id: 'sellPrice', label: 'Sale price per coin', prefix: '$', default: '3500', rule: 'nonneg' },
    { kind: 'number', id: 'sellFees', label: 'Fees on the sale', prefix: '$', default: '10', rule: 'nonneg', optionalAs: 0 },
  ],
  compute: (v) => {
    const status = v.status as FilingStatus;
    const other = n(v.other);
    const rows = v.rewards as Record<string, number | string>[];
    const rewards: Reward[] = [];
    for (let i = 0; i < rows.length; i++) {
      const date = parseIsoDate(String(rows[i].date ?? ''));
      if (!date) return { error: `Reward ${i + 1} date: ${DATE_HINT}` };
      rewards.push({ date, qty: Number(rows[i].qty), fmv: Number(rows[i].fmv) });
    }
    const rt = rewardsTax(status, other, rewards);

    const sellQty = n(v.sellQty);
    let saleTax = 0;
    let gain = 0;
    let st = 0;
    let lt = 0;
    let niit = 0;
    let saleYear: number | null = null;
    if (sellQty > 0) {
      const sellDate = parseIsoDate(String(v.sellDate));
      if (!sellDate) return { error: `Sale date: ${DATE_HINT}` };
      const sale = { date: sellDate, qty: sellQty, price: n(v.sellPrice), fees: n(v.sellFees) };
      if (sale.fees > sale.qty * sale.price) return { error: 'Sale fees are more than the sale itself. Check the numbers.', field: 'sellFees' };
      // Basis of each reward is its fair market value when received. Sold oldest first.
      const lots: Lot[] = rewards.map((r, i) => ({ label: `Reward ${i + 1}`, date: r.date, qty: r.qty, price: r.fmv, fees: 0 }));
      const m = matchLots(lots, sale, 'fifo');
      if (!m.uses) {
        return { error: `You're selling ${fmtUpTo(sellQty, 8)} coins but only ${fmtUpTo(m.available, 8)} were received on or before the sale date.`, field: 'sellQty' };
      }
      st = m.uses.filter((u) => !u.longTerm).reduce((a, u) => a + u.gain, 0);
      lt = m.uses.filter((u) => u.longTerm).reduce((a, u) => a + u.gain, 0);
      gain = st + lt;
      saleYear = sellDate.y;
      // Rewards received in the sale's year are already in that year's income.
      const sameYear = rt.byYear.get(sellDate.y) ?? 0;
      const g = gainsTax(status, other + sameYear, st, lt);
      saleTax = g.federal;
      niit = g.niit;
    }
    const total = rt.tax + saleTax;
    const years = [...rt.byYear.keys()];
    const notes = [
      'Rewards are ordinary income at their fair market value when you gain control of them (Rev. Rul. 2023-14). That value becomes your cost basis.',
      'Federal estimate with 2026 brackets and the standard deduction for every year entered. State tax is not included.',
    ];
    if (years.length > 1 || (saleYear !== null && !rt.byYear.has(saleYear))) {
      notes.push('Rewards or the sale fall in more than one calendar year. Each year is taxed on its own, using the same other income you entered.');
    }
    return {
      hero: { label: 'Estimated federal tax, rewards plus sale', value: fmtMoney0(Math.max(0, total)) },
      stats: [
        { label: 'Staking income', value: fmtMoney(rt.income), sub: 'fair market value when received', highlight: true },
        { label: 'Tax on rewards', value: fmtMoney0(rt.tax), sub: `taxed as ordinary income, up to ${fmtPct(rt.topMarginal * 100, 0)}` },
        { label: gain >= 0 ? 'Gain on the sale' : 'Loss on the sale', value: fmtMoney(gain), sub: sellQty > 0 ? 'sale price minus value when received' : 'no sale entered' },
        { label: 'Short-term part', value: fmtMoney(st), sub: 'held 1 year or less' },
        { label: 'Long-term part', value: fmtMoney(lt), sub: 'held more than 1 year' },
        { label: 'Tax on the sale', value: fmtMoney0(saleTax), sub: niit > 0 ? `includes ${fmtMoney0(niit)} NIIT` : 'capital gains rules' },
      ],
      summary:
        sellQty > 0
          ? `Your rewards are ${fmtMoney0(rt.income)} of income, taxed about ${fmtMoney0(rt.tax)}. Selling adds a ${fmtMoney0(gain)} ${gain >= 0 ? 'gain' : 'loss'} and ${fmtMoney0(saleTax)} of tax.`
          : `Your rewards are ${fmtMoney0(rt.income)} of income, taxed about ${fmtMoney0(rt.tax)}. You owe that even if you never sell.`,
      table: {
        caption: 'Rewards and cost basis',
        columns: ['Reward', 'Received', 'Coins', 'Value when received'],
        rows: rewards.map((r, i) => [
          `Reward ${i + 1}`,
          `${r.date.y}-${String(r.date.m).padStart(2, '0')}-${String(r.date.d).padStart(2, '0')}`,
          fmtUpTo(r.qty, 8),
          fmtMoney(r.qty * r.fmv),
        ]),
      },
      notes,
    };
  },
};

export default config;
