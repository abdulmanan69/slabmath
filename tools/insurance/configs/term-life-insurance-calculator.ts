import { fmt, fmtMoney0 } from '@/lib/format';
import { SSA_SURVIVOR_2026 } from '@/lib/data/insurance-2026-life';
import { LIFE_ROUND_TO, termLife, type LifeBasis } from '@/lib/math/insurance';
import type { SimpleConfig } from '../../types';
import { money, n, pct } from './_fields';

const SSA = SSA_SURVIVOR_2026.value;

const config: SimpleConfig = {
  title: 'Term life insurance need',
  fields: [
    money('debts', 'Debts and final expenses (not the mortgage)', '20000', {
      hint: 'Car loans, credit cards, student loans, plus funeral costs.',
    }),
    money('income', 'Your annual income', '75000'),
    {
      kind: 'number',
      id: 'years',
      label: 'Years to replace income',
      unit: 'yr',
      unitSpoken: 'years',
      default: '10',
      rule: 'int-positive',
      max: 50,
      hint: 'Until your youngest is through school or your spouse can retire.',
    },
    money('mortgage', 'Mortgage balance', '250000', { optionalAs: 0 }),
    money('education', 'Education costs to fund', '100000', { optionalAs: 0, hint: 'Your estimate for the kids’ college or other schooling.' }),
    money('existing', 'Life coverage you already have', '75000', {
      optionalAs: 0,
      hint: 'Group life through work plus any policies you own.',
    }),
    money('savings', 'Savings your family would use', '25000', {
      optionalAs: 0,
      hint: 'Cash and investments. Leave out retirement money your spouse will need later.',
    }),
    pct('inflation', 'Inflation (your assumption)', '3', { max: 15, hint: 'How fast your family’s costs rise each year.' }),
    pct('ret', 'Return on the payout (your assumption)', '5', {
      max: 15,
      hint: 'What the money earns while your family draws it down.',
    }),
    {
      kind: 'select',
      id: 'basis',
      label: 'Base the suggestion on',
      default: 'max',
      options: [
        { value: 'max', label: 'The higher of the two methods' },
        { value: 'dime', label: 'DIME method' },
        { value: 'income', label: 'Income replacement method' },
      ],
    },
  ],
  compute: (v) => {
    const r = termLife(
      {
        debts: n(v.debts),
        income: n(v.income),
        years: n(v.years),
        mortgage: n(v.mortgage),
        education: n(v.education),
        existingCoverage: n(v.existing),
        savings: n(v.savings),
        inflationPct: n(v.inflation),
        returnPct: n(v.ret),
      },
      v.basis as LifeBasis,
    );
    const income = n(v.income);
    const multiple = income > 0 ? `${fmt(r.suggested / income, 1)}× your income` : 'No income entered';

    return {
      hero: r.suggested > 0 ? { label: 'Coverage to buy', value: fmtMoney0(r.suggested) } : { label: 'Coverage to buy', value: '$0' },
      summary:
        r.suggested > 0
          ? `DIME puts your need at ${fmtMoney0(r.dime)} and income replacement at ${fmtMoney0(r.incomeReplacement)}. After ${fmtMoney0(r.offsets)} of coverage and savings you already have, shop for a ${fmtMoney0(r.suggested)} term policy.`
          : `Your existing coverage and savings (${fmtMoney0(r.offsets)}) already cover both methods. No new policy needed on these numbers.`,
      stats: [
        { label: 'DIME need', value: fmtMoney0(r.dime), sub: 'Debt + income × years + mortgage + education' },
        { label: 'Income replacement need', value: fmtMoney0(r.incomeReplacement), sub: `${fmt(n(v.years))} years of income, inflation-adjusted, in today’s dollars` },
        { label: 'Coverage and savings you have', value: fmtMoney0(r.offsets) },
        { label: 'Gap, DIME', value: fmtMoney0(r.dimeGap), highlight: v.basis !== 'income' && r.dimeGap >= r.incomeGap },
        { label: 'Gap, income replacement', value: fmtMoney0(r.incomeGap), highlight: v.basis === 'income' || (v.basis === 'max' && r.incomeGap > r.dimeGap) },
        { label: 'Suggested policy', value: fmtMoney0(r.suggested), sub: multiple },
      ],
      table: {
        caption: 'Income replacement by year',
        columns: ['Year', 'Income needed', 'Payout needed today'],
        rows: r.rows.map((row) => [String(row.year), fmtMoney0(row.need), fmtMoney0(row.pv)]),
      },
      notes: [
        `Rounded up to the next ${fmtMoney0(LIFE_ROUND_TO)}.`,
        `Social Security may also pay survivors: ${SSA.childPct}% of your benefit to each eligible child, ${SSA.spouseMinPct}% to ${SSA.spouseFullPct}% to a surviving spouse depending on age, and a one-time ${fmtMoney0(SSA.lumpSumDeathPayment)}. Neither method counts it, so these numbers lean conservative.`,
        'Group life through work can end when you leave the job. Count it only if you expect to keep it.',
        'Estimate, not financial advice.',
      ],
    };
  },
};

export default config;
