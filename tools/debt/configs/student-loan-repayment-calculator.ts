/**
 * Federal student loan payments under the plans that exist in 2026: the 10-year
 * Standard plan (baseline), the Repayment Assistance Plan, income-based
 * repayment for loans made before July 1, 2026, and the Tiered Standard plan for
 * loans made on or after July 1, 2026. ICR, PAYE and SAVE are not modeled.
 */
import { fmt, fmtMoney, fmtMoney0, fmtMonths } from '@/lib/format';
import {
  DIRECT_LOAN_ADD_ON,
  IBR_RULES,
  POVERTY_GUIDELINES,
  RAP_BASE_PAYMENT,
  RAP_RULES,
  STANDARD_YEARS,
  TIERED_STANDARD,
  TREASURY_10YR_MAY_2026,
} from '@/lib/data/debt-2026';
import {
  ibrMonthlyPayment,
  payoffFixedPayment,
  paymentToTheCent,
  povertyGuideline,
  rapMonthlyPayment,
  rapPercent,
  simulateRap,
  tieredStandardYears,
  type PovertyRegion,
} from '@/lib/math/debt';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);

/** 2026-27 undergraduate Direct Loan rate: 4.468 + 2.05 = 6.518, shown to two decimals. */
const UNDERGRAD_2026 = Math.min(
  TREASURY_10YR_MAY_2026.value.highYieldPct + DIRECT_LOAN_ADD_ON.value.undergrad.addOnPct,
  DIRECT_LOAN_ADD_ON.value.undergrad.capPct,
);
export const DEFAULT_RATE = UNDERGRAD_2026.toFixed(2);

const config: SimpleConfig = {
  title: 'Student loan repayment',
  fields: [
    {
      kind: 'number',
      id: 'balance',
      label: 'Federal loan balance',
      prefix: '$',
      default: '35000',
      rule: 'positive',
      max: 2_000_000,
      hint: 'Total principal on your federal Direct Loans. Your servicer and StudentAid.gov show it.',
    },
    {
      kind: 'number',
      id: 'rate',
      label: 'Interest rate',
      unit: '%',
      unitSpoken: 'percent',
      default: DEFAULT_RATE,
      rule: 'nonneg',
      max: 20,
      hint: `Default is the 2026-27 undergraduate Direct Loan rate. Several loans? Use the weighted average.`,
    },
    {
      kind: 'number',
      id: 'agi',
      label: 'Adjusted gross income (AGI)',
      prefix: '$',
      unit: '/yr',
      unitSpoken: 'per year',
      default: '55000',
      rule: 'nonneg',
      max: 10_000_000,
      hint: 'From your latest federal return. Married filing jointly: use the joint AGI.',
    },
    {
      kind: 'select',
      id: 'married',
      label: 'Married',
      default: 'no',
      options: [
        { value: 'no', label: 'No' },
        { value: 'yes', label: 'Yes' },
      ],
      hint: 'A spouse counts in your IBR family size.',
    },
    {
      kind: 'number',
      id: 'dependents',
      label: 'Dependents you claim',
      default: '0',
      rule: 'int-nonneg',
      max: 20,
      hint: 'Children or others you claim on your tax return. Not you or your spouse.',
    },
    {
      kind: 'select',
      id: 'region',
      label: 'Where you live',
      default: 'contiguous',
      options: [
        { value: 'contiguous', label: '48 states or DC' },
        { value: 'alaska', label: 'Alaska' },
        { value: 'hawaii', label: 'Hawaii' },
      ],
      hint: 'Sets the poverty guideline IBR uses.',
    },
    {
      kind: 'select',
      id: 'borrowed',
      label: 'When you first borrowed',
      default: 'mid',
      options: [
        { value: 'pre2014', label: 'Before July 1, 2014' },
        { value: 'mid', label: 'July 1, 2014 to June 30, 2026' },
        { value: 'new', label: 'July 1, 2026 or later' },
      ],
      hint: 'Loans made on or after July 1, 2026 can use only Tiered Standard and RAP.',
    },
  ],
  compute: (v) => {
    const balance = n(v.balance);
    const rate = n(v.rate);
    const agi = n(v.agi);
    const dependents = n(v.dependents);
    const married = v.married === 'yes';
    const region = v.region as PovertyRegion;
    const borrowed = v.borrowed as 'pre2014' | 'mid' | 'new';
    const isNew = borrowed === 'new';

    // Baseline: the 10-year standard payment.
    const stdMonths = STANDARD_YEARS.value * 12;
    const std = paymentToTheCent(balance, rate, stdMonths);
    const stdRun = payoffFixedPayment(balance, rate, std);

    // RAP.
    const rapRules = RAP_RULES.value;
    const rapRaw = rapMonthlyPayment(agi, dependents, RAP_BASE_PAYMENT.value, rapRules);
    const rap = Math.round(rapRaw * 100) / 100;
    const rapRun = simulateRap(balance, rate, rap, rapRules);
    const rapPct = rapPercent(agi, RAP_BASE_PAYMENT.value);
    const rapHelp = rapRun.firstMonth.waived + rapRun.firstMonth.match;

    // IBR (loans made before July 1, 2026) or Tiered Standard (loans made on or after).
    const familySize = 1 + (married ? 1 : 0) + dependents;
    const poverty = povertyGuideline(POVERTY_GUIDELINES.value, region, familySize);
    const ibrPct = borrowed === 'pre2014' ? IBR_RULES.value.pctOld : IBR_RULES.value.pctNew;
    const ibrYears = borrowed === 'pre2014' ? IBR_RULES.value.yearsOld : IBR_RULES.value.yearsNew;
    const ibr = Math.round(ibrMonthlyPayment(agi, poverty, ibrPct, std, IBR_RULES.value.povertyMultiple) * 100) / 100;
    const tierYears = tieredStandardYears(balance, TIERED_STANDARD.value);
    const tier = paymentToTheCent(balance, rate, tierYears * 12);
    const tierRun = payoffFixedPayment(balance, rate, tier);

    const rapTerm = rapRun.paidOff ? `${fmtMonths(rapRun.months)} to payoff` : `${fmt(rapRules.paymentsToCancel)} payments, then canceled`;
    const rapNote = rapRun.paidOff
      ? `to payoff; ${fmtMoney0(rapRun.paidByYou)} from you, ${fmtMoney0(rapRun.principalMatched)} matched`
      : `then ${fmtMoney0(rapRun.forgiven)} is canceled; ${fmtMoney0(rapRun.paidByYou)} from you`;

    const stats: { label: string; value: string; sub?: string; highlight?: boolean }[] = [
      {
        label: 'RAP payment',
        value: `${fmtMoney(rap)}/mo`,
        sub:
          rap <= rapRules.minimumMonthly
            ? `the $${fmt(rapRules.minimumMonthly)} minimum applies`
            : `${fmt(rapPct)}% of AGI ÷ 12${dependents ? `, minus $${fmt(rapRules.dependentReductionMonthly)} × ${fmt(dependents)}` : ''}`,
        highlight: true,
      },
      isNew
        ? { label: 'Tiered Standard', value: `${fmtMoney(tier)}/mo`, sub: `${fmt(tierYears)}-year term for a ${fmtMoney0(balance)} balance` }
        : {
            label: 'IBR payment',
            value: `${fmtMoney(ibr)}/mo`,
            sub: ibr >= std ? 'capped at the 10-year payment' : `${fmt(ibrPct)}% of AGI over ${fmtMoney0(poverty * IBR_RULES.value.povertyMultiple)}`,
          },
      { label: '10-year total paid', value: fmtMoney(stdRun.totalPaid), sub: `${fmtMoney(stdRun.totalInterest)} of it interest` },
      { label: 'RAP at a flat income', value: rapRun.paidOff ? fmtMonths(rapRun.months) : '30 yr', sub: rapNote },
      {
        label: 'RAP help, month one',
        value: fmtMoney(rapHelp),
        sub: `${fmtMoney(rapRun.firstMonth.waived)} interest waived + ${fmtMoney(rapRun.firstMonth.match)} principal match`,
      },
    ];
    if (!isNew) {
      stats.push({ label: 'Poverty guideline used', value: fmtMoney0(poverty), sub: `2026 HHS, household of ${fmt(familySize)}` });
    }

    const rows: string[][] = [
      [
        `Standard, 10-year${isNew ? ' (baseline only)' : ''}`,
        fmtMoney(std),
        '10 yr',
        fmtMoney(stdRun.totalPaid),
        isNew ? 'Not offered on loans made on or after July 1, 2026' : 'Fixed payment',
      ],
    ];
    if (isNew) {
      rows.push(['Tiered Standard', fmtMoney(tier), `${fmt(tierYears)} yr`, fmtMoney(tierRun.totalPaid), 'Term set by balance']);
    }
    rows.push(['RAP (flat income)', fmtMoney(rap), rapTerm, fmtMoney(rapRun.paidByYou), 'Payment resets yearly with AGI']);
    if (!isNew) {
      rows.push([
        'IBR',
        fmtMoney(ibr),
        `Up to ${fmt(ibrYears)} yr`,
        ibr >= std ? fmtMoney(stdRun.totalPaid) : 'Depends on income',
        `Balance left after ${fmt(ibrYears)} yr is forgiven`,
      ]);
    }

    const lead =
      rap > std
        ? `At this income RAP (${fmtMoney(rap)}) costs more a month than the 10-year payment of ${fmtMoney(std)}.`
        : `RAP starts at ${fmtMoney(rap)} a month against ${fmtMoney(std)} on the 10-year plan.`;
    const tail = isNew
      ? ` Tiered Standard is ${fmtMoney(tier)} over ${fmt(tierYears)} years.`
      : ` IBR would be ${fmtMoney(ibr)}${ibr < rap ? ', the lowest payment here' : ''}.`;

    const notes = [
      `${isNew ? 'RAP uses' : 'RAP and IBR use'} this AGI for every year. Real payments reset each year when you recertify income.`,
      isNew
        ? 'Loans made on or after July 1, 2026 can use only Tiered Standard and RAP. The 10-year figure is a baseline.'
        : 'ICR, PAYE and SAVE are not modeled. The 2025 law moves borrowers in income-contingent plans out by July 1, 2028.',
      'A balance canceled under RAP or IBR can count as federal taxable income. The broad exclusion ended after December 31, 2025.',
    ];
    if (rapRun.firstMonth.waived > 0) {
      notes.unshift(`Your RAP payment is below the ${fmtMoney(rapRun.firstMonth.interest)} of interest due each month, so the unpaid interest is waived, not added.`);
    }

    return {
      hero: { label: '10-year standard payment', value: fmtMoney(std), unit: '/mo' },
      stats,
      summary: `${lead}${tail}`,
      notes,
      table: {
        caption: 'Plan comparison',
        columns: ['Plan', 'Monthly', 'Term', 'Total you pay', 'Note'],
        rows,
      },
    };
  },
};

export default config;
