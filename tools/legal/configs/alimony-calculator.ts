import { fmtMoney, fmtMoney0 } from '@/lib/format';
import { alimony, AL_SUPPORTED, stateName } from '@/lib/math/alimony';
import { STATES } from '@/lib/data/legal-state-links-2026';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
/** Math-layer field names to this form's field ids. */
const FIELD: Record<string, string> = { lowerGross: 'lg', higherNet: 'hn', lowerNet: 'ln' };

const config: SimpleConfig = {
  title: 'Alimony',
  fields: [
    {
      kind: 'select',
      id: 'state',
      label: 'State',
      default: 'IL',
      options: STATES.map((s) => ({
        value: s.code,
        label: (AL_SUPPORTED as readonly string[]).includes(s.code) ? s.name : `${s.name} (factors, statute link)`,
      })),
      hint: 'Formula for Illinois and Colorado. Statutory caps for Texas, Massachusetts and Florida. Other states use factors.',
    },
    { kind: 'number', id: 'hg', label: 'Higher earner’s gross annual income', prefix: '$', default: '120,000', rule: 'nonneg' },
    { kind: 'number', id: 'lg', label: 'Lower earner’s gross annual income', prefix: '$', default: '40,000', rule: 'nonneg' },
    { kind: 'number', id: 'hn', label: 'Higher earner’s net annual income', prefix: '$', default: '90,000', rule: 'nonneg', hint: 'After income tax and FICA. Illinois and Florida use net.' },
    { kind: 'number', id: 'ln', label: 'Lower earner’s net annual income', prefix: '$', default: '34,000', rule: 'nonneg' },
    { kind: 'number', id: 'years', label: 'Years married', unit: 'yr', unitSpoken: 'years', default: '12', rule: 'int-nonneg', max: 80, hint: 'Wedding to the date the divorce was filed.' },
    { kind: 'number', id: 'months', label: 'Plus months', unit: 'mo', unitSpoken: 'months', default: '0', rule: 'int-nonneg', max: 11 },
    {
      kind: 'select',
      id: 'prior',
      label: 'Does the higher earner already pay support from a prior relationship?',
      default: 'no',
      options: [
        { value: 'no', label: 'No' },
        { value: 'yes', label: 'Yes' },
      ],
      hint: 'Illinois only. A yes takes the case off the guideline.',
    },
  ],
  compute: (v) => {
    const r = alimony({
      state: v.state as string,
      higherGross: n(v.hg),
      lowerGross: n(v.lg),
      higherNet: n(v.hn),
      lowerNet: n(v.ln),
      years: n(v.years),
      months: n(v.months),
      priorSupport: v.prior === 'yes',
    });
    if ('error' in r) return { error: r.error, field: FIELD[r.field] ?? '_form' };
    const name = stateName(v.state as string);
    const disclaimer = 'Estimate, not legal advice. A judge decides whether alimony is owed at all.';
    if (r.kind === 'none') {
      return {
        hero: { label: `${name} alimony`, value: 'No estimate' },
        stats: [
          { label: 'How it’s set', value: r.title, sub: r.link.label },
          ...(r.termText ? [{ label: 'Advisory term', value: r.termText }] : []),
        ],
        summary: r.reason,
        notes: [`${r.link.label}: ${r.link.url}`, disclaimer, ...r.notes],
      };
    }
    if (r.kind === 'formula') {
      return {
        hero: { label: 'Guideline alimony per month', value: fmtMoney(r.monthly) },
        stats: [
          { label: 'Per year', value: fmtMoney0(r.monthly * 12) },
          { label: 'Guideline term', value: r.termText, highlight: true },
          ...(r.termMonths !== null ? [{ label: 'Total over the term', value: fmtMoney0(r.monthly * r.termMonths), sub: 'before any change' }] : []),
          { label: 'Method', value: name, sub: r.method },
        ],
        summary: `The ${name} guideline points to about ${fmtMoney0(r.monthly)} a month from the higher earner. The judge can depart from it with findings.`,
        notes: [disclaimer, ...r.notes],
      };
    }
    const range = r.monthlyLow !== undefined ? `${fmtMoney0(r.monthlyLow)} to ${fmtMoney0(r.monthly)}` : fmtMoney0(r.monthly);
    return {
      hero: { label: 'Most the statute allows per month', value: fmtMoney(r.monthly) },
      stats: [
        { label: 'Monthly limit', value: range, sub: r.method },
        { label: 'Length limit', value: r.termText, highlight: true },
        { label: 'Per year at the limit', value: fmtMoney0(r.monthly * 12) },
      ],
      summary: `${name} caps alimony at about ${range} a month here. That’s a ceiling, not a likely award. The judge sets the actual amount, which can be lower.`,
      notes: [disclaimer, ...r.notes],
    };
  },
};

export default config;
