import { fmtMoney0 } from '@/lib/format';
import { HDHP_2026, HSA_CATCH_UP_2026, HSA_LIMIT_2026 } from '@/lib/data/insurance-2026-hsa';
import { ACA_MAX_OOP_2026 } from '@/lib/data/insurance-2026-tax';
import { crossovers, outOfPocket, planCost, spendingLevels, type Coverage, type PlanInput } from '@/lib/math/insurance';
import type { SimpleConfig } from '../../types';
import { coverageField, money, n, pct } from './_fields';

const H = HDHP_2026.value;

const config: SimpleConfig = {
  title: 'HDHP vs PPO',
  fields: [
    coverageField('Used to check the HDHP against the 2026 HSA rules.'),
    money('spending', 'Expected medical spending in 2026', '2000', {
      hint: 'Total allowed cost of care before insurance pays. Last year’s claims are a good guide.',
    }),
    money('hdhpPremium', 'HDHP: your annual premium', '1200', { hint: 'Per-paycheck premium × paychecks per year.' }),
    money('hdhpDed', 'HDHP: deductible', '3000'),
    pct('hdhpCoins', 'HDHP: your coinsurance', '20', { hint: 'Your share after the deductible.' }),
    money('hdhpOop', 'HDHP: out-of-pocket max', '6500', { rule: 'positive' }),
    money('hdhpEmployer', 'HDHP: employer HSA deposit', '500', { optionalAs: 0 }),
    money('ppoPremium', 'PPO: your annual premium', '2400'),
    money('ppoDed', 'PPO: deductible', '1000'),
    pct('ppoCoins', 'PPO: your coinsurance', '10'),
    money('ppoOop', 'PPO: out-of-pocket max', '4000', { rule: 'positive' }),
    money('yourHsa', 'Your own HSA contribution (optional)', '0', {
      optionalAs: 0,
      hint: 'Tax saved on it counts in the HDHP’s favor.',
    }),
    pct('hsaTax', 'Tax rate saved on your HSA money', '30', {
      max: 60,
      hint: 'Federal bracket + state rate, + 7.65% FICA if it goes through payroll.',
    }),
  ],
  compute: (v) => {
    const cov = v.coverage as Coverage;
    const spending = n(v.spending);
    if (n(v.hdhpDed) > n(v.hdhpOop)) return { error: 'The HDHP deductible can’t be more than its out-of-pocket max.', field: 'hdhpDed' };
    if (n(v.ppoDed) > n(v.ppoOop)) return { error: 'The PPO deductible can’t be more than its out-of-pocket max.', field: 'ppoDed' };

    const taxSaved = (n(v.yourHsa) * n(v.hsaTax)) / 100;
    const hdhp: PlanInput = {
      premium: n(v.hdhpPremium),
      deductible: n(v.hdhpDed),
      coinsPct: n(v.hdhpCoins),
      oopMax: n(v.hdhpOop),
      credits: n(v.hdhpEmployer) + taxSaved,
    };
    const ppo: PlanInput = { premium: n(v.ppoPremium), deductible: n(v.ppoDed), coinsPct: n(v.ppoCoins), oopMax: n(v.ppoOop) };

    const hCost = planCost(hdhp, spending);
    const pCost = planCost(ppo, spending);
    const diff = Math.abs(hCost - pCost);
    const cheaper = Math.abs(hCost - pCost) < 0.5 ? null : hCost < pCost ? 'HDHP' : 'PPO';
    const xs = crossovers(hdhp, ppo);
    const lowEnd = planCost(hdhp, 0) <= planCost(ppo, 0) ? 'HDHP' : 'PPO';
    const other = lowEnd === 'HDHP' ? 'PPO' : 'HDHP';

    let crossText: string;
    if (xs.length === 0) crossText = `The ${lowEnd} is cheaper or equal at every spending level.`;
    else if (xs.length === 1) crossText = `The ${lowEnd} wins below ${fmtMoney0(xs[0])} of spending, the ${other} above it.`;
    else crossText = `The cheaper plan switches at ${xs.map(fmtMoney0).join(' and ')} of spending.`;

    const hWorst = hdhp.premium + hdhp.oopMax - (hdhp.credits ?? 0);
    const pWorst = ppo.premium + ppo.oopMax;

    const notes: string[] = [];
    const minDed = cov === 'self' ? H.minDeductibleSelf : H.minDeductibleFamily;
    const maxOop = cov === 'self' ? H.maxOopSelf : H.maxOopFamily;
    if (hdhp.deductible < minDed || hdhp.oopMax > maxOop) {
      notes.push(
        `These HDHP numbers miss the 2026 HSA rules for ${cov === 'self' ? 'self-only' : 'family'} coverage (deductible at least ${fmtMoney0(minDed)}, out-of-pocket max no more than ${fmtMoney0(maxOop)}). It may not be HSA-eligible unless it’s a bronze or catastrophic Exchange plan.`,
      );
    }
    const aca = ACA_MAX_OOP_2026.value[cov];
    if (ppo.oopMax > aca) notes.push(`The PPO out-of-pocket max is above the 2026 ACA ceiling of ${fmtMoney0(aca)}. Double-check it against the plan summary.`);
    const hsaCap = HSA_LIMIT_2026.value[cov] + HSA_CATCH_UP_2026.value;
    if (n(v.yourHsa) + n(v.hdhpEmployer) > hsaCap) {
      notes.push(`Your HSA money plus the employer’s is over the 2026 limit (${fmtMoney0(HSA_LIMIT_2026.value[cov])}, or ${fmtMoney0(hsaCap)} at 55+).`);
    }
    notes.push('Copays aren’t modeled separately. Leave out preventive care your plan covers in full.');

    const levels = spendingLevels([hdhp, ppo], spending);
    return {
      hero: cheaper
        ? { label: `The ${cheaper} saves you this much at ${fmtMoney0(spending)} of care`, value: fmtMoney0(diff) }
        : { label: `At ${fmtMoney0(spending)} of care`, value: 'Even' },
      summary: `At ${fmtMoney0(spending)} of care, the HDHP costs ${fmtMoney0(hCost)} all in and the PPO ${fmtMoney0(pCost)}. ${crossText}`,
      stats: [
        {
          label: 'HDHP total cost',
          value: fmtMoney0(hCost),
          sub: `${fmtMoney0(hdhp.premium)} premium + ${fmtMoney0(outOfPocket(hdhp, spending))} care − ${fmtMoney0(hdhp.credits ?? 0)} HSA money`,
          highlight: cheaper === 'HDHP',
        },
        {
          label: 'PPO total cost',
          value: fmtMoney0(pCost),
          sub: `${fmtMoney0(ppo.premium)} premium + ${fmtMoney0(outOfPocket(ppo, spending))} care`,
          highlight: cheaper === 'PPO',
        },
        { label: 'Break-even spending', value: xs.length ? fmtMoney0(xs[0]) : 'None', sub: xs.length ? 'Where the cheaper plan switches' : `${lowEnd} never loses` },
        { label: 'HDHP worst case', value: fmtMoney0(hWorst), sub: 'Premium + out-of-pocket max − HSA money' },
        { label: 'PPO worst case', value: fmtMoney0(pWorst), sub: 'Premium + out-of-pocket max' },
        { label: 'HSA money on the HDHP', value: fmtMoney0(hdhp.credits ?? 0), sub: 'Employer deposit + tax you save' },
      ],
      table: {
        caption: 'Cost by spending level',
        columns: ['Medical spending', 'HDHP total', 'PPO total', 'Cheaper'],
        rows: levels.map((s) => {
          const a = planCost(hdhp, s);
          const b = planCost(ppo, s);
          return [fmtMoney0(s), fmtMoney0(a), fmtMoney0(b), Math.abs(a - b) < 0.5 ? 'Even' : a < b ? 'HDHP' : 'PPO'];
        }),
      },
      notes,
    };
  },
};

export default config;
