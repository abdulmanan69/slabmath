import { fmtMoney, fmtMoney0, fmtPct } from '@/lib/format';
import { childSupport, CS_SUPPORTED, stateName } from '@/lib/math/child-support';
import { STATES } from '@/lib/data/legal-state-links-2026';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

const config: SimpleConfig = {
  title: 'Child support',
  fields: [
    {
      kind: 'select',
      id: 'state',
      label: 'State',
      default: 'TX',
      options: STATES.map((s) => ({
        value: s.code,
        label: (CS_SUPPORTED as readonly string[]).includes(s.code) ? s.name : `${s.name} (official calculator link)`,
      })),
      hint: 'Numbers for Mississippi, Nevada, New York, Texas and Wisconsin. Other states link to the official calculator.',
    },
    { kind: 'number', id: 'kids', label: 'Children in this case', default: '1', rule: 'int-positive', max: 12 },
    {
      kind: 'number',
      id: 'you',
      label: 'Your annual income',
      prefix: '$',
      default: '60,000',
      rule: 'nonneg',
      hint: 'Texas: net resources. New York: gross minus FICA and city tax. Mississippi: gross minus taxes and mandatory retirement. Nevada and Wisconsin: gross.',
    },
    { kind: 'number', id: 'other', label: 'Other parent’s annual income', prefix: '$', default: '45,000', rule: 'nonneg', hint: 'Same definition. Used for New York, and for shared or equal time.' },
    {
      kind: 'number',
      id: 'nights',
      label: 'Overnights a year the children spend with you',
      unit: 'nights',
      default: '80',
      rule: 'int-nonneg',
      max: 365,
      hint: 'Every other weekend is about 52 to 80. Equal time is 182 or 183.',
    },
    { kind: 'number', id: 'others', label: 'Other children the paying parent supports', default: '0', rule: 'int-nonneg', max: 12, hint: 'Kids from another relationship, living with them or not.' },
  ],
  compute: (v) => {
    const r = childSupport({
      state: v.state as string,
      children: n(v.kids),
      yourIncome: n(v.you),
      otherIncome: n(v.other),
      yourNights: n(v.nights),
      otherChildren: n(v.others),
    });
    const name = stateName(v.state as string);
    if (r.kind === 'none') {
      return {
        hero: { label: `${name} guideline amount`, value: 'No estimate' },
        stats: [{ label: 'Official source', value: r.title, sub: r.link.label }],
        summary: r.reason,
        notes: [`${r.link.label}: ${r.link.url}`, 'Estimate tool, not legal advice. Only the court or your state child support agency sets an order.', ...r.notes],
      };
    }
    const who = r.payer === 'you' ? 'You pay' : 'The other parent pays';
    const stats = [
      { label: 'Per year', value: fmtMoney0(r.monthly * 12) },
      { label: 'Who pays', value: r.payer === 'you' ? 'You' : 'Other parent', sub: r.method },
      ...(r.incomeUsedMonthly !== null ? [{ label: 'Monthly income used', value: fmtMoney0(r.incomeUsedMonthly), sub: 'paying parent' }] : []),
      ...r.extra.map((e) => ({
        label: e.label,
        value: e.unit === 'pct' ? fmtPct(e.value, 1) : fmtMoney0(e.value),
        sub: e.sub,
      })),
    ];
    return {
      hero: { label: 'Guideline support per month', value: fmtMoney(r.monthly) },
      stats,
      summary: `${who} about ${fmtMoney0(r.monthly)} a month under the ${name} guideline. Courts can deviate, so treat this as a starting point.`,
      notes: ['Estimate, not legal advice. Only a court or your state child support agency sets an order.', ...r.notes],
    };
  },
};

export default config;
