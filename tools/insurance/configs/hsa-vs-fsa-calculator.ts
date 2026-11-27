import { fmtMoney0, fmtPct } from '@/lib/format';
import { FSA_LIMITS_2026 } from '@/lib/data/insurance-2026-fsa';
import { hsaVsFsa, type Coverage, type FsaRule } from '@/lib/math/insurance';
import type { SimpleConfig } from '../../types';
import { age55Field, coverageField, federalRateField, ficaField, money, n, stateRateField } from './_fields';

const FSA = FSA_LIMITS_2026.value;

const config: SimpleConfig = {
  title: 'HSA vs FSA',
  fields: [
    coverageField('Sets the HSA limit. An HSA needs an HSA-eligible high-deductible plan.'),
    age55Field,
    money('spending', 'Medical spending you expect in 2026', '1500', {
      hint: 'Out-of-pocket costs either account could pay: deductible, copays, prescriptions, dental, vision.',
    }),
    money('contribution', 'Amount you’d set aside from pay', '2500', {
      hint: `Tested in both accounts. Capped at each 2026 limit (FSA ${fmtMoney0(FSA.salaryReduction)}).`,
    }),
    money('employerHsa', 'Employer HSA deposit', '500', { optionalAs: 0, hint: 'Counts toward the HSA limit.' }),
    money('employerFsa', 'Employer FSA contribution', '0', { optionalAs: 0 }),
    federalRateField,
    stateRateField,
    {
      kind: 'select',
      id: 'stateHsa',
      label: 'Does your state tax HSA contributions?',
      default: 'no',
      options: [
        { value: 'no', label: 'No, it follows the federal rules' },
        { value: 'yes', label: 'Yes (California does)' },
      ],
    },
    {
      kind: 'select',
      id: 'hsaPayroll',
      label: 'How HSA money goes in',
      default: 'yes',
      options: [
        { value: 'yes', label: 'Through payroll (also skips FICA)' },
        { value: 'no', label: 'Direct deposit, deducted at tax time (no FICA savings)' },
      ],
    },
    ficaField,
    {
      kind: 'select',
      id: 'fsaRule',
      label: 'Your FSA’s leftover rule',
      default: 'carryover',
      options: [
        { value: 'carryover', label: `Carryover (up to ${fmtMoney0(FSA.maxCarryover)} into 2027)` },
        { value: 'grace', label: 'Grace period (2½ months into 2027)' },
        { value: 'none', label: 'Neither: use it or lose it' },
      ],
      hint: 'Plan documents say which one. A plan can offer one or the other, not both.',
    },
  ],
  compute: (v) => {
    const r = hsaVsFsa({
      coverage: v.coverage as Coverage,
      age55: v.age55 === 'yes',
      spending: n(v.spending),
      contribution: n(v.contribution),
      employerHsa: n(v.employerHsa),
      employerFsa: n(v.employerFsa),
      federalPct: n(v.federal),
      statePct: n(v.state),
      stateTaxesHsa: v.stateHsa === 'yes',
      hsaViaPayroll: v.hsaPayroll === 'yes',
      ficaPct: n(v.fica),
      fsaRule: v.fsaRule as FsaRule,
    });
    const { hsa, fsa } = r;
    const kept = fsa.leftover - fsa.forfeited;
    const ruleLabel = v.fsaRule === 'carryover' ? 'Carried into 2027' : v.fsaRule === 'grace' ? 'Used in the grace period' : 'Kept after year end';

    const notes: string[] = [];
    if (hsa.capped > 0) {
      notes.push(
        `Your HSA amount is capped at ${fmtMoney0(hsa.yours)}. The 2026 limit is ${fmtMoney0(r.hsaLimit)}, and the employer's ${fmtMoney0(hsa.employer)} counts toward it.`,
      );
    }
    if (fsa.capped > 0) notes.push(`The FSA takes at most ${fmtMoney0(r.fsaLimit)} of salary reduction for 2026, so ${fmtMoney0(fsa.capped)} stays in your paycheck.`);
    if (v.fsaRule === 'grace') {
      notes.push(`Grace period assumption: 2½ months of spending at your 2026 pace (${fmtMoney0(r.graceAbsorb)}) uses up leftover FSA money.`);
    }
    if (v.stateHsa === 'yes') notes.push('Your state taxes HSA contributions, so the HSA saves only federal tax, plus FICA if it goes through payroll.');
    notes.push('An HSA requires HSA-eligible coverage and no general-purpose FSA. A limited-purpose (dental and vision) FSA can sit beside it.');
    notes.push('Assumes HSA eligibility for all 12 months of 2026. For a partial year, run the HSA contribution calculator.');

    return {
      hero:
        r.winner === 'Tie'
          ? { label: 'HSA vs FSA this year', value: 'Tie' }
          : { label: `${r.winner} comes out ahead by`, value: fmtMoney0(r.difference) },
      summary:
        `With ${fmtMoney0(n(v.spending))} of expected care, the HSA is worth ${fmtMoney0(hsa.netValue)} to you this year and the FSA ${fmtMoney0(fsa.netValue)}. ` +
        (fsa.forfeited > 0 ? `The FSA would forfeit ${fmtMoney0(fsa.forfeited)}. ` : 'The FSA forfeits nothing. ') +
        (hsa.leftover > 0 ? `The HSA keeps ${fmtMoney0(hsa.leftover)} for later years.` : 'The HSA is fully spent.'),
      stats: [
        { label: 'HSA tax savings', value: fmtMoney0(hsa.taxSavings), sub: `${fmtPct(hsa.taxPct)} on ${fmtMoney0(hsa.yours)}` },
        { label: 'HSA left to roll over', value: fmtMoney0(hsa.leftover), sub: 'Never forfeited' },
        { label: 'FSA tax savings', value: fmtMoney0(fsa.taxSavings), sub: `${fmtPct(fsa.taxPct)} on ${fmtMoney0(fsa.yours)}` },
        { label: 'FSA forfeiture risk', value: fmtMoney0(fsa.forfeited), sub: 'Money you lose at year end', highlight: fsa.forfeited > 0 },
        { label: ruleLabel, value: fmtMoney0(kept), sub: v.fsaRule === 'none' ? 'Use-it-or-lose-it plan' : 'FSA money not lost' },
        { label: 'Net value, HSA vs FSA', value: `${fmtMoney0(hsa.netValue)} vs ${fmtMoney0(fsa.netValue)}`, sub: 'Tax saved + employer money − forfeited', highlight: true },
      ],
      table: {
        caption: 'Side-by-side breakdown',
        columns: ['Item', 'HSA', 'FSA'],
        rows: [
          ['Your money in', fmtMoney0(hsa.yours), fmtMoney0(fsa.yours)],
          ['Employer money in', fmtMoney0(hsa.employer), fmtMoney0(fsa.employer)],
          ['Tax rate saved', fmtPct(hsa.taxPct), fmtPct(fsa.taxPct)],
          ['Tax savings', fmtMoney0(hsa.taxSavings), fmtMoney0(fsa.taxSavings)],
          ['Left at end of 2026', fmtMoney0(hsa.leftover), fmtMoney0(fsa.leftover)],
          ['Forfeited', fmtMoney0(hsa.forfeited), fmtMoney0(fsa.forfeited)],
          ['Net value', fmtMoney0(hsa.netValue), fmtMoney0(fsa.netValue)],
        ],
      },
      notes,
    };
  },
};

export default config;
