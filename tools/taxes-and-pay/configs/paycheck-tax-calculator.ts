import { fmtMoney, fmtMoney0, fmtPct } from '@/lib/format';
import { STATE_AGENCY_DIRECTORY, STATE_NAMES, STATE_RULES_2026 } from '@/lib/data/tax-2026-states';
import { SOCIAL_SECURITY_2026 } from '@/lib/data/tax-2026-federal';
import { FILING_STATUS_OPTIONS, type FilingStatus } from '@/lib/math/tax-core';
import { paycheck } from '@/lib/math/paycheck';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

function stateLabel(code: string): string {
  const name = STATE_NAMES[code];
  const rule = STATE_RULES_2026[code]?.value;
  if (!rule) return `${name} (enter your rate)`;
  if (rule.kind === 'none') return `${name} (no tax on wages)`;
  const pct = fmtPct(rule.rate * 100);
  if (rule.zeroUpTo !== undefined) return `${name} (${pct} over ${fmtMoney0(rule.zeroUpTo)})`;
  if (rule.surtax) return `${name} (${pct}, plus ${fmtPct(rule.surtax.rate * 100)} surtax)`;
  return `${name} (flat ${pct})`;
}

export const STATE_OPTIONS = Object.keys(STATE_NAMES).map((code) => ({ value: code, label: stateLabel(code) }));

const FREQ: Record<string, string> = { '52': 'weekly', '26': 'every two weeks', '24': 'twice a month', '12': 'monthly' };

const config: SimpleConfig = {
  title: 'Paycheck taxes',
  fields: [
    { kind: 'number', id: 'gross', label: 'Gross pay per paycheck', prefix: '$', default: '2500', rule: 'positive', max: 1_000_000 },
    {
      kind: 'select',
      id: 'freq',
      label: 'Pay frequency',
      default: '26',
      options: [
        { value: '52', label: 'Weekly (52 a year)' },
        { value: '26', label: 'Every two weeks (26 a year)' },
        { value: '24', label: 'Twice a month (24 a year)' },
        { value: '12', label: 'Monthly (12 a year)' },
      ],
    },
    { kind: 'select', id: 'status', label: 'Filing status', default: 'single', options: FILING_STATUS_OPTIONS },
    {
      kind: 'number',
      id: 'retire',
      label: 'Pre-tax 401(k) or 403(b) per paycheck',
      prefix: '$',
      default: '150',
      rule: 'nonneg',
      hint: 'Traditional, not Roth. Cuts income tax, not Social Security or Medicare.',
    },
    {
      kind: 'number',
      id: 'health',
      label: 'Pre-tax health, FSA or HSA per paycheck',
      prefix: '$',
      default: '100',
      rule: 'nonneg',
      hint: 'Section 125 payroll deductions. These cut income tax and Social Security and Medicare.',
    },
    { kind: 'select', id: 'state', label: 'State you work in', default: 'IL', options: STATE_OPTIONS },
    {
      kind: 'number',
      id: 'stateRate',
      label: 'Your state tax rate, if not built in',
      unit: '%',
      unitSpoken: 'percent',
      default: '4',
      rule: 'nonneg',
      max: 15,
      hint: 'Used only for states marked "enter your rate". Last year\'s state tax divided by your wages is a good start.',
    },
  ],
  compute: (v) => {
    const gross = n(v.gross);
    const retire = n(v.retire);
    const health = n(v.health);
    if (retire + health >= gross) return { error: 'Pre-tax deductions have to be less than your gross pay.', field: 'retire' };
    const periods = n(v.freq);
    const status = v.status as FilingStatus;
    const state = String(v.state);
    const r = paycheck({
      grossPerPeriod: gross,
      periods,
      status,
      retirementPerPeriod: retire,
      section125PerPeriod: health,
      state,
      otherStateRatePct: n(v.stateRate),
    });
    const p = r.perPeriod;
    const stateName = STATE_NAMES[state];
    const stateSub =
      r.state.kind === 'none'
        ? 'no tax on wages'
        : r.state.kind === 'user'
          ? `your ${fmtPct(r.state.ratePct)} rate`
          : `${fmtPct(r.state.rule.rate * 100)} 2026 rate`;

    const notes = [
      'Federal income tax is a 2026 estimate: yearly pay, minus pre-tax deductions and the standard deduction, run through the 2026 brackets. Your W-4 and the IRS Pub 15-T method can withhold a little more or less.',
    ];
    if (r.state.kind === 'user') {
      notes.push(`${stateName} isn't built in, so the state line uses the rate you entered. Find ${stateName}'s withholding tables through ${STATE_AGENCY_DIRECTORY.value}.`);
    } else if (r.state.kind === 'flat') {
      notes.push(`${stateName} rate only. State exemptions, deductions, credits and local income taxes aren't subtracted, so the state line can run a little high.`);
    }
    if (r.hitsWageBase) notes.push(`Social Security stops once your 2026 wages pass ${fmtMoney0(SOCIAL_SECURITY_2026.value.wageBase)}. The per-paycheck figure is the yearly total spread evenly.`);
    if (r.hitsAddlMedicare) notes.push('Includes the 0.9% Additional Medicare Tax your employer must withhold on wages over $200,000 a year.');

    return {
      hero: { label: 'Take-home pay per paycheck', value: fmtMoney(p.takeHome) },
      stats: [
        { label: 'Federal income tax (est.)', value: fmtMoney(p.federal), sub: `${fmtPct(r.marginal * 100, 0)} bracket`, highlight: true },
        { label: 'Social Security', value: fmtMoney(p.ss), sub: '6.2% to the 2026 wage base' },
        { label: 'Medicare', value: fmtMoney(p.medicare), sub: r.hitsAddlMedicare ? '1.45% plus 0.9% over $200,000' : '1.45% of wages' },
        { label: 'State income tax', value: fmtMoney(p.state), sub: stateSub },
        { label: 'Pre-tax deductions', value: fmtMoney(p.retirement + p.s125), sub: '401(k) plus Section 125' },
        { label: 'Total tax rate', value: fmtPct(r.totalTaxPct, 1), sub: `${fmtMoney(r.annual.takeHome)} take-home a year` },
      ],
      summary: `Paid ${FREQ[String(periods)]}, you keep ${fmtMoney(p.takeHome)} of each ${fmtMoney(gross)} check after taxes and pre-tax deductions, about ${fmtMoney(r.annual.takeHome)} for 2026.`,
      table: {
        caption: 'Paycheck breakdown',
        columns: ['Line', 'Per paycheck', 'Per year'],
        rows: [
          ['Gross pay', fmtMoney(p.gross), fmtMoney(r.annual.gross)],
          ['401(k) or 403(b)', fmtMoney(p.retirement), fmtMoney(r.annual.retirement)],
          ['Health, FSA or HSA', fmtMoney(p.s125), fmtMoney(r.annual.s125)],
          ['Federal income tax (est.)', fmtMoney(p.federal), fmtMoney(r.annual.federal)],
          ['Social Security', fmtMoney(p.ss), fmtMoney(r.annual.ss)],
          ['Medicare', fmtMoney(p.medicare), fmtMoney(r.annual.medicare + r.annual.addl)],
          [`${stateName} income tax`, fmtMoney(p.state), fmtMoney(r.annual.state)],
          ['Take-home pay', fmtMoney(p.takeHome), fmtMoney(r.annual.takeHome)],
        ],
      },
      notes,
    };
  },
};

export default config;
