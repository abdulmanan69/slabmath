import { fmt, fmtMoney, fmtMoney0 } from '@/lib/format';
import { HSA_CATCH_UP_2026, HSA_LIMIT_2026, HSA_RULES_2026 } from '@/lib/data/insurance-2026-hsa';
import { cents, hsaLimit, hsaRoom, type Coverage } from '@/lib/math/insurance';
import type { SimpleConfig } from '../../types';
import { age55Field, coverageField, money, n, pct } from './_fields';

const L = HSA_LIMIT_2026.value;
const CU = HSA_CATCH_UP_2026.value;
const RULES = HSA_RULES_2026.value;

const config: SimpleConfig = {
  title: 'HSA contribution room',
  fields: [
    coverageField('Family if your HDHP covers anyone besides you.'),
    age55Field,
    {
      kind: 'number',
      id: 'months',
      label: 'Months HSA-eligible in 2026',
      unit: 'mo',
      unitSpoken: 'months',
      default: '12',
      rule: 'int-positive',
      max: 12,
      hint: 'Count months with HSA-eligible coverage on the 1st of the month and no Medicare.',
    },
    {
      kind: 'select',
      id: 'lastMonth',
      label: 'Use the last-month rule?',
      default: 'no',
      options: [
        { value: 'no', label: 'No: prorate by months' },
        { value: 'yes', label: 'Yes: I’m eligible on Dec 1, 2026' },
      ],
      hint: 'Lets a mid-year starter contribute the full-year amount, with a testing period.',
    },
    pct('share', 'Your share of the family limit', '100', {
      hint: 'Married, both with HSAs and family coverage? The limit splits 50/50 unless you agree otherwise.',
    }),
    money('employer', 'Employer contributions for 2026', '500', { optionalAs: 0 }),
    money('yours', 'Your contributions so far for 2026', '2000', { optionalAs: 0, hint: 'Payroll and direct deposits.' }),
    {
      kind: 'number',
      id: 'paychecks',
      label: 'Paychecks left in 2026 (optional)',
      default: '2',
      rule: 'int-nonneg',
      max: 60,
      optionalAs: 0,
      hint: 'Splits the room per paycheck. Direct deposits for 2026 count until the April 15, 2027 filing deadline.',
    },
  ],
  compute: (v) => {
    const coverage = v.coverage as Coverage;
    const input = {
      coverage,
      age55: v.age55 === 'yes',
      monthsEligible: n(v.months),
      lastMonthRule: v.lastMonth === 'yes',
      sharePct: n(v.share),
      employer: n(v.employer),
      yours: n(v.yours),
    };
    const r = hsaRoom(input);
    const paychecks = n(v.paychecks);
    const perCheck = paychecks > 0 ? Math.floor((r.room / paychecks) * 100) / 100 : 0;

    const notes: string[] = [];
    if (r.usedLastMonthRule) {
      const prorated = hsaLimit({ ...input, lastMonthRule: false }).limit;
      notes.push(
        `Testing period: stay HSA-eligible through Dec 31, 2027. If you don’t (other than death or disability), ${fmtMoney(cents(r.limit - prorated))} becomes taxable income plus a ${RULES.testingPeriodAdditionalTaxPct}% additional tax.`,
      );
    }
    if (r.excess > 0) {
      notes.push(
        `Ask your HSA custodian to remove the ${fmtMoney(r.excess)} excess and its earnings. Excess left in the account owes a ${RULES.excessContributionExcisePct}% excise tax for each year it stays.`,
      );
    }
    if (coverage === 'family' && input.sharePct < 100) notes.push(`Your spouse’s HSA gets the other ${fmt(100 - input.sharePct)}% of the family base limit. Each spouse’s catch-up goes in their own HSA.`);
    notes.push('Your limit drops to zero starting the first month you’re enrolled in Medicare.');
    notes.push('Employer deposits and your own deposits share this one limit.');

    const monthsSub = r.usedLastMonthRule ? 'Last-month rule: full year' : `${r.monthsUsed} of 12 months`;
    return {
      hero: r.excess > 0 ? { label: 'Over your 2026 limit by', value: fmtMoney(r.excess) } : { label: 'Room left to contribute for 2026', value: fmtMoney(r.room) },
      summary:
        r.excess > 0
          ? `Your 2026 limit is ${fmtMoney(r.limit)} and ${fmtMoney(r.contributed)} is already in. Stop contributions and fix the ${fmtMoney(r.excess)} excess.`
          : `Your 2026 limit is ${fmtMoney(r.limit)}. With ${fmtMoney(r.contributed)} already in from you and your employer, you can add ${fmtMoney(r.room)} more.`,
      stats: [
        { label: 'Your 2026 limit', value: fmtMoney(r.limit), sub: monthsSub, highlight: true },
        { label: 'Base limit, full year', value: fmtMoney0(r.baseAnnual), sub: coverage === 'self' ? 'Self-only coverage' : `Family, your ${fmt(input.sharePct)}% share` },
        { label: 'Catch-up, full year', value: fmtMoney0(r.catchUpAnnual), sub: input.age55 ? 'Age 55 or older' : 'Under 55' },
        { label: 'Already contributed', value: fmtMoney(r.contributed), sub: 'Employer + you' },
        { label: 'Per paycheck to max out', value: paychecks > 0 ? fmtMoney(perCheck) : '—', sub: paychecks > 0 ? `Over ${fmt(paychecks)} paychecks` : 'Enter paychecks left' },
        { label: 'Monthly limit', value: fmtMoney(cents((r.baseAnnual + r.catchUpAnnual) / 12)), sub: '1/12 of the annual amount' },
      ],
      table: {
        caption: '2026 HSA limits',
        columns: ['Coverage', 'Under 55', '55 or older'],
        rows: [
          ['Self-only', fmtMoney0(L.self), fmtMoney0(L.self + CU)],
          ['Family', fmtMoney0(L.family), fmtMoney0(L.family + CU)],
        ],
      },
      notes,
    };
  },
};

export default config;
