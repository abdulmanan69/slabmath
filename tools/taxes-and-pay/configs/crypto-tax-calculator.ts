import { fmt, fmtMoney, fmtMoney0, fmtPct, fmtUpTo } from '@/lib/format';
import { FILING_STATUS_OPTIONS, type FilingStatus } from '@/lib/math/tax-core';
import { gainsTax, matchLots, parseIsoDate, type Lot, type LotMethod } from '@/lib/math/crypto-tax';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const DATE_HINT = 'Use YYYY-MM-DD, like 2025-03-14.';

const config: SimpleConfig = {
  title: 'Crypto capital gains tax',
  fields: [
    { kind: 'select', id: 'status', label: 'Filing status', default: 'single', options: FILING_STATUS_OPTIONS },
    {
      kind: 'number',
      id: 'other',
      label: 'Other income this year',
      prefix: '$',
      default: '85000',
      rule: 'nonneg',
      hint: 'Wages and other ordinary income before deductions. The 2026 standard deduction comes off for you.',
    },
    {
      kind: 'rows',
      id: 'lots',
      label: 'Buy lots',
      itemLabel: 'Lot',
      fields: [
        { kind: 'text', id: 'label', label: 'Label (optional)', default: '', maxLength: 40 },
        { kind: 'text', id: 'date', label: 'Buy date', default: '', maxLength: 10, hint: 'YYYY-MM-DD' },
        { kind: 'number', id: 'qty', label: 'Quantity', default: '', rule: 'positive' },
        { kind: 'number', id: 'price', label: 'Price per coin', prefix: '$', default: '', rule: 'nonneg' },
        { kind: 'number', id: 'fees', label: 'Fees paid', prefix: '$', default: '0', rule: 'nonneg', optionalAs: 0 },
      ],
      default: [
        { label: 'Exchange buy', date: '2024-03-15', qty: '0.5', price: '42000', fees: '25' },
        { label: 'Dip buy', date: '2026-01-20', qty: '0.4', price: '88000', fees: '30' },
      ],
      minRows: 1,
      maxRows: 20,
      hint: 'Every purchase of this coin you still hold. Fees on a buy add to its cost basis.',
    },
    { kind: 'text', id: 'sellDate', label: 'Sale date', default: '2026-11-15', maxLength: 10, hint: DATE_HINT },
    { kind: 'number', id: 'sellQty', label: 'Quantity sold', default: '0.6', rule: 'positive' },
    { kind: 'number', id: 'sellPrice', label: 'Sale price per coin', prefix: '$', default: '95000', rule: 'nonneg' },
    { kind: 'number', id: 'sellFees', label: 'Fees on the sale', prefix: '$', default: '45', rule: 'nonneg', optionalAs: 0 },
    {
      kind: 'select',
      id: 'method',
      label: 'Lot method',
      default: 'fifo',
      options: [
        { value: 'fifo', label: 'FIFO: oldest coins first (IRS default)' },
        { value: 'hifo', label: 'HIFO: highest cost first' },
        { value: 'specific', label: 'Specific ID: in the order listed above' },
      ],
    },
  ],
  compute: (v) => {
    const status = v.status as FilingStatus;
    const sellDate = parseIsoDate(String(v.sellDate));
    if (!sellDate) return { error: `Sale date: ${DATE_HINT}` };
    const rows = v.lots as Record<string, number | string>[];
    const lots: Lot[] = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const date = parseIsoDate(String(row.date ?? ''));
      if (!date) return { error: `Lot ${i + 1} buy date: ${DATE_HINT}` };
      lots.push({ label: String(row.label || `Lot ${i + 1}`), date, qty: Number(row.qty), price: Number(row.price), fees: Number(row.fees) });
    }
    const sale = { date: sellDate, qty: n(v.sellQty), price: n(v.sellPrice), fees: n(v.sellFees) };
    if (sale.fees > sale.qty * sale.price) return { error: 'Sale fees are more than the sale itself. Check the numbers.', field: 'sellFees' };
    const m = matchLots(lots, sale, v.method as LotMethod);
    if (!m.uses) {
      return { error: `You're selling ${fmtUpTo(sale.qty, 8)} but only ${fmtUpTo(m.available, 8)} were bought on or before the sale date.`, field: 'sellQty' };
    }
    const st = m.uses.filter((u) => !u.longTerm).reduce((a, u) => a + u.gain, 0);
    const lt = m.uses.filter((u) => u.longTerm).reduce((a, u) => a + u.gain, 0);
    const proceeds = m.uses.reduce((a, u) => a + u.proceeds, 0);
    const basis = m.uses.reduce((a, u) => a + u.basis, 0);
    const t = gainsTax(status, n(v.other), st, lt);
    const gain = st + lt;
    const notes = [
      'Federal estimate with 2026 brackets and the standard deduction. Assumes no other capital gains or losses this year and that your other income is not investment income. State tax is not included.',
    ];
    if (t.carryover > 0) notes.push(`Net loss: ${fmtMoney0(t.lossDeduction)} offsets other income this year and ${fmtMoney0(t.carryover)} carries forward.`);
    if (v.method !== 'fifo') notes.push('HIFO and specific ID need records that identify which units you sold: the date each was bought and its cost. Without them the IRS treats the sale as FIFO.');
    return {
      hero: { label: 'Estimated federal tax on this sale', value: fmtMoney0(Math.max(0, t.federal)) },
      stats: [
        { label: gain >= 0 ? 'Total gain' : 'Total loss', value: fmtMoney(gain), sub: `${fmtMoney0(proceeds)} proceeds - ${fmtMoney0(basis)} basis`, highlight: true },
        { label: 'Short-term gain', value: fmtMoney(st), sub: `held 1 year or less, ${fmtPct(t.marginal * 100, 0)} bracket` },
        { label: 'Long-term gain', value: fmtMoney(lt), sub: 'held more than 1 year, 0/15/20%' },
        { label: 'Tax on short-term', value: fmtMoney0(t.shortTermTax), sub: 'ordinary 2026 brackets' },
        { label: 'Tax on long-term', value: fmtMoney0(t.longTermTax), sub: `${fmtMoney0(t.ltBreakdown.at0)} at 0%, ${fmtMoney0(t.ltBreakdown.at15)} at 15%` },
        { label: 'Net investment income tax', value: fmtMoney0(t.niit), sub: '3.8% above the MAGI threshold' },
      ],
      summary:
        gain >= 0
          ? `Selling ${fmtUpTo(sale.qty, 8)} coins is a ${fmtMoney0(gain)} gain, and about ${fmtMoney0(Math.max(0, t.federal))} in 2026 federal tax.`
          : `Selling ${fmtUpTo(sale.qty, 8)} coins is a ${fmtMoney0(-gain)} loss, which cuts your 2026 federal tax by about ${fmtMoney0(-t.federal)}.`,
      table: {
        caption: 'Lots matched to the sale',
        columns: ['Lot', 'Bought', 'Qty', 'Basis', 'Proceeds', 'Gain', 'Term'],
        rows: m.uses.map((u) => [
          u.label,
          `${u.date.y}-${String(u.date.m).padStart(2, '0')}-${String(u.date.d).padStart(2, '0')}`,
          fmtUpTo(u.qty, 8),
          fmtMoney(u.basis),
          fmtMoney(u.proceeds),
          fmtMoney(u.gain),
          `${u.longTerm ? 'Long' : 'Short'} (${fmt(u.daysHeld)} days)`,
        ]),
      },
      notes,
    };
  },
};

export default config;
