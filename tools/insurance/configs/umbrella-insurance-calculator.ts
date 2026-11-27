import { fmt, fmtMoney0 } from '@/lib/format';
import { GARNISHMENT_CAP_2026, UMBRELLA_GUIDANCE_2026 } from '@/lib/data/insurance-2026-life';
import { umbrella } from '@/lib/math/insurance';
import type { SelectField, SimpleConfig } from '../../types';
import { money, n } from './_fields';

const yesNo = (id: string, label: string, def: 'yes' | 'no'): SelectField => ({
  kind: 'select',
  id,
  label,
  default: def,
  options: [
    { value: 'no', label: 'No' },
    { value: 'yes', label: 'Yes' },
  ],
});

const RISKS: { id: string; label: string; def: 'yes' | 'no'; name: string }[] = [
  { id: 'pool', label: 'Pool, hot tub or trampoline?', def: 'no', name: 'pool' },
  { id: 'teen', label: 'Teen or new driver in the house?', def: 'yes', name: 'teen driver' },
  { id: 'rental', label: 'Own rental property?', def: 'no', name: 'rental property' },
  { id: 'dog', label: 'Own a dog?', def: 'yes', name: 'dog' },
  { id: 'boat', label: 'Own a boat or other watercraft?', def: 'no', name: 'boat' },
];

const STEP = UMBRELLA_GUIDANCE_2026.value.incrementUsd;
const GARNISH = GARNISHMENT_CAP_2026.value.pctOfDisposable;

const config: SimpleConfig = {
  title: 'Umbrella insurance amount',
  fields: [
    money('netWorth', 'Net worth', '600000', {
      hint: 'Home equity, savings, investments and vehicles, minus what you owe.',
    }),
    money('income', 'Annual income', '100000'),
    {
      kind: 'number',
      id: 'years',
      label: 'Years of future pay at risk',
      unit: 'yr',
      unitSpoken: 'years',
      default: '10',
      rule: 'int-nonneg',
      max: 40,
      hint: 'Your assumption: how long a judgment could follow you.',
    },
    ...RISKS.map((r) => yesNo(r.id, r.label, r.def)),
    money('perRisk', 'Cushion per risk factor', '500000', {
      hint: 'A rule of thumb, not an insurer figure. Raise it for bigger risks.',
    }),
    money('autoNow', 'Your auto liability limit, per accident', '300000'),
    money('autoReq', 'Auto limit the umbrella insurer requires', '250000', {
      hint: 'From your umbrella quote. Each insurer sets its own minimums.',
    }),
    money('homeNow', 'Your home liability limit', '100000'),
    money('homeReq', 'Home limit the umbrella insurer requires', '300000', { hint: 'From your umbrella quote.' }),
  ],
  compute: (v) => {
    const checked = RISKS.filter((r) => v[r.id] === 'yes');
    const r = umbrella({
      netWorth: n(v.netWorth),
      income: n(v.income),
      yearsExposed: n(v.years),
      riskCount: checked.length,
      perRisk: n(v.perRisk),
    });

    const gaps: { name: string; now: number; req: number }[] = [
      { name: 'auto', now: n(v.autoNow), req: n(v.autoReq) },
      { name: 'home', now: n(v.homeNow), req: n(v.homeReq) },
    ].filter((g) => g.now < g.req);

    const notes = gaps.map(
      (g) =>
        `Raise ${g.name} liability from ${fmtMoney0(g.now)} to ${fmtMoney0(g.req)} before you buy. If you don’t, the umbrella treats the missing ${fmtMoney0(g.req - g.now)} as your deductible.`,
    );
    notes.push('Required underlying limits vary by insurer. Use the numbers on your own quote.');
    notes.push(`Federal law caps ordinary wage garnishment at ${GARNISH}% of disposable pay. Where state law allows less, the lower amount applies.`);
    notes.push('An umbrella pays liability claims against you. It won’t pay for damage to your own home or car.');
    notes.push('Estimate, not legal advice.');

    const riskText = checked.length ? `${fmtMoney0(r.riskAddOn)} for ${checked.map((c) => c.name).join(', ')}` : 'no risk-factor cushion';
    return {
      hero: { label: 'Suggested umbrella policy', value: fmtMoney0(r.suggested) },
      summary:
        `Your exposure is about ${fmtMoney0(r.exposure)}: ${fmtMoney0(n(v.netWorth))} net worth, ${fmtMoney0(r.futureEarnings)} of future pay, and ${riskText}. ` +
        `Umbrellas sell in ${fmtMoney0(STEP)} steps, so buy ${fmtMoney0(r.suggested)}.` +
        (gaps.length ? ` Fix the ${gaps.map((g) => g.name).join(' and ')} limit first.` : ''),
      stats: [
        { label: 'Net worth at risk', value: fmtMoney0(Math.max(0, n(v.netWorth))) },
        { label: 'Future pay at risk', value: fmtMoney0(r.futureEarnings), sub: `${GARNISH}% of pay × ${fmt(n(v.years))} years` },
        { label: 'Risk-factor cushion', value: fmtMoney0(r.riskAddOn), sub: `${checked.length} of ${RISKS.length} factors` },
        { label: 'Total exposure', value: fmtMoney0(r.exposure), highlight: true },
        { label: 'Protection on an auto claim', value: fmtMoney0(Math.max(n(v.autoNow), n(v.autoReq)) + r.suggested), sub: n(v.autoNow) < n(v.autoReq) ? 'Required auto limit + umbrella' : 'Auto limit + umbrella' },
        { label: 'Protection on a home claim', value: fmtMoney0(Math.max(n(v.homeNow), n(v.homeReq)) + r.suggested), sub: n(v.homeNow) < n(v.homeReq) ? 'Required home limit + umbrella' : 'Home limit + umbrella' },
      ],
      table: {
        caption: 'How the amount builds',
        columns: ['Piece', 'Amount'],
        rows: [
          ['Net worth', fmtMoney0(Math.max(0, n(v.netWorth)))],
          [`Future pay (${GARNISH}% × ${fmt(n(v.years))} years)`, fmtMoney0(r.futureEarnings)],
          [`Risk cushion (${checked.length} × ${fmtMoney0(n(v.perRisk))})`, fmtMoney0(r.riskAddOn)],
          ['Total exposure', fmtMoney0(r.exposure)],
          [`Rounded up to the next ${fmtMoney0(STEP)}`, fmtMoney0(r.suggested)],
        ],
      },
      notes,
    };
  },
};

export default config;
