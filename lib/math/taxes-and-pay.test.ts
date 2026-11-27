import { describe, expect, it } from 'vitest';
import { runConfig } from '../validate';
import {
  contractorRateToMatch,
  employeeFica,
  gainsTax,
  incomeTax,
  isLongTerm,
  longTermGainsTax,
  marginalRate,
  matchLots,
  niit,
  overtimeWeek,
  parseIsoDate,
  payConversions,
  paycheck,
  rewardsTax,
  selfEmploymentTax,
  stateIncomeTax,
  type Lot,
} from './taxes-and-pay';
import paycheckConfig from '../../tools/taxes-and-pay/configs/paycheck-tax-calculator';
import w2Config from '../../tools/taxes-and-pay/configs/1099-vs-w2-calculator';
import hourlyConfig from '../../tools/taxes-and-pay/configs/hourly-to-salary-calculator';
import overtimeConfig from '../../tools/taxes-and-pay/configs/overtime-calculator';
import cryptoConfig from '../../tools/taxes-and-pay/configs/crypto-tax-calculator';
import stakingConfig from '../../tools/taxes-and-pay/configs/crypto-staking-tax-calculator';

const d = (s: string) => {
  const r = parseIsoDate(s);
  if (!r) throw new Error(`bad date ${s}`);
  return r;
};

describe('2026 federal income tax', () => {
  it('matches the Rev. Proc. 2025-32 base amounts at each bracket edge', () => {
    expect(incomeTax(12_400, 'single')).toBeCloseTo(1_240, 6);
    expect(incomeTax(50_400, 'single')).toBeCloseTo(5_800, 6);
    expect(incomeTax(105_700, 'single')).toBeCloseTo(17_966, 6);
    expect(incomeTax(640_600, 'single')).toBeCloseTo(192_979.25, 4);
    expect(incomeTax(100_800, 'mfj')).toBeCloseTo(11_600, 6);
    expect(incomeTax(768_700, 'mfj')).toBeCloseTo(206_583.5, 4);
    expect(incomeTax(67_450, 'hoh')).toBeCloseTo(7_740, 6);
    expect(incomeTax(384_350, 'mfs')).toBeCloseTo(103_291.75, 4);
  });

  it('is zero at zero and never negative', () => {
    expect(incomeTax(0, 'single')).toBe(0);
    expect(incomeTax(-5_000, 'mfj')).toBe(0);
  });

  it('marginal rate moves up at the bracket edge', () => {
    expect(marginalRate(50_399, 'single')).toBe(0.12);
    expect(marginalRate(50_400, 'single')).toBe(0.22);
    expect(marginalRate(10_000_000, 'single')).toBe(0.37);
  });
});

describe('payroll and self-employment tax', () => {
  it('caps Social Security at the $184,500 wage base and adds 0.9% over $200,000', () => {
    const f = employeeFica(250_000);
    expect(f.ss).toBeCloseTo(11_439, 6);
    expect(f.medicare).toBeCloseTo(3_625, 6);
    expect(f.addl).toBeCloseTo(450, 6);
  });

  it('SE tax is 15.3% of 92.35% of profit, half deductible', () => {
    const s = selfEmploymentTax(100_000, 'single');
    expect(s.base).toBeCloseTo(92_350, 6);
    expect(s.total).toBeCloseTo(92_350 * 0.153, 6);
    expect(s.halfDeduction).toBeCloseTo((92_350 * 0.153) / 2, 6);
  });

  it('SE tax is zero under $400 of net earnings', () => {
    expect(selfEmploymentTax(400, 'single').total).toBe(0);
    expect(selfEmploymentTax(500, 'single').total).toBeGreaterThan(0);
  });
});

describe('state income tax', () => {
  it('flat, none, zero-bracket and surtax states', () => {
    expect(stateIncomeTax('IL', 100_000, 0).tax).toBeCloseTo(4_950, 6);
    expect(stateIncomeTax('TX', 100_000, 9).tax).toBe(0);
    expect(stateIncomeTax('MS', 10_000, 0).tax).toBe(0);
    expect(stateIncomeTax('MS', 20_000, 0).tax).toBeCloseTo(400, 6);
    expect(stateIncomeTax('OH', 26_050, 0).tax).toBe(0);
    expect(stateIncomeTax('OH', 36_050, 0).tax).toBeCloseTo(332 + 275, 6);
    expect(stateIncomeTax('MA', 1_207_750, 0).tax).toBeCloseTo(1_207_750 * 0.05 + 100_000 * 0.04, 4);
  });

  it('states not built in use the entered rate', () => {
    const r = stateIncomeTax('CA', 80_000, 5);
    expect(r.kind).toBe('user');
    expect(r.tax).toBeCloseTo(4_000, 6);
    expect(stateIncomeTax('FL', 80_000, 0).kind).toBe('user');
  });
});

describe('paycheck', () => {
  it('default biweekly Illinois paycheck', () => {
    const r = paycheck({
      grossPerPeriod: 2_500,
      periods: 26,
      status: 'single',
      retirementPerPeriod: 150,
      section125PerPeriod: 100,
      state: 'IL',
      otherStateRatePct: 4,
    });
    expect(r.annual.federal).toBeCloseTo(4_840, 6);
    expect(r.annual.ss).toBeCloseTo(3_868.8, 6);
    expect(r.annual.state).toBeCloseTo(2_895.75, 6);
    expect(r.perPeriod.takeHome).toBe(1_768.87);
  });

  it('pay under the standard deduction owes no federal income tax', () => {
    const r = paycheck({ grossPerPeriod: 1_000, periods: 12, status: 'single', retirementPerPeriod: 0, section125PerPeriod: 0, state: 'TX', otherStateRatePct: 0 });
    expect(r.annual.federal).toBe(0);
    expect(r.annual.state).toBe(0);
  });

  it('config: defaults compute; deductions over gross is a form error; bad state rate is a field error', () => {
    expect(runConfig(paycheckConfig).ok).toBe(true);
    const over = runConfig(paycheckConfig, { gross: '200', retire: '150', health: '100' });
    expect(over.ok).toBe(false);
    const bad = runConfig(paycheckConfig, { stateRate: '40' });
    expect(bad.ok === false && bad.errors.stateRate).toBeTruthy();
    expect(runConfig(paycheckConfig, { gross: '-1' }).ok).toBe(false);
  });
});

describe('1099 vs W-2', () => {
  const base = { salary: 90_000, benefits: 9_000, ptoDays: 20, hoursPerWeek: 40, expenses: 3_000, status: 'single' as const, useQbi: true };

  it('default offer needs about $56.28 an hour and matches after-tax money', () => {
    const r = contractorRateToMatch(base);
    expect(r.billableHours).toBe(1_920);
    expect(r.w2.afterTax + 9_000).toBeCloseTo(81_145, 0);
    expect(r.contractor.afterTax).toBeCloseTo(r.target, 2);
    expect(r.rate).toBeCloseTo(56.28, 2);
  });

  it('no QBI needs a higher rate', () => {
    expect(contractorRateToMatch({ ...base, useQbi: false }).rate).toBeGreaterThan(contractorRateToMatch(base).rate);
  });

  it('config: over 200 days off is a field error; zero hours is a field error', () => {
    expect(runConfig(w2Config).ok).toBe(true);
    const r = runConfig(w2Config, { pto: '201' });
    expect(r.ok === false && r.errors.pto).toBeTruthy();
    const h = runConfig(w2Config, { hours: '0' });
    expect(h.ok === false && h.errors.hours).toBeTruthy();
  });
});

describe('hourly to salary', () => {
  it('$25 an hour, 50 weeks plus 10 paid days = $52,000', () => {
    const r = payConversions({ amount: 25, per: 'hour', hoursPerWeek: 40, weeksWorked: 50, ptoDays: 10, otHoursPerWeek: 0 });
    expect(r.paidHours).toBe(2_080);
    expect(r.annual).toBe(52_000);
    expect(r.biweek).toBe(2_000);
  });

  it('salary back to hourly, with overtime at 1.5x', () => {
    const r = payConversions({ amount: 52_000, per: 'year', hoursPerWeek: 40, weeksWorked: 52, ptoDays: 0, otHoursPerWeek: 0 });
    expect(r.rate).toBe(25);
    const ot = payConversions({ amount: 20, per: 'hour', hoursPerWeek: 40, weeksWorked: 50, ptoDays: 0, otHoursPerWeek: 5 });
    expect(ot.annual).toBe(20 * 2_000 + 30 * 250);
  });

  it('config: weeks plus days off over a year is an error', () => {
    expect(runConfig(hourlyConfig).ok).toBe(true);
    expect(runConfig(hourlyConfig, { weeks: '52', pto: '20' }).ok).toBe(false);
    expect(runConfig(hourlyConfig, { weeks: '53' }).ok).toBe(false);
  });
});

describe('overtime', () => {
  const week = [8, 10, 8, 13, 8, 0, 0];

  it('federal: 1.5x over 40 only', () => {
    const r = overtimeWeek(22, week, 'federal');
    expect(r.ot15).toBe(7);
    expect(r.ot2).toBe(0);
    expect(r.pay).toBe(1_111);
  });

  it('California: daily overtime and double time over 12', () => {
    const r = overtimeWeek(22, week, 'CA');
    expect(r.regular).toBe(40);
    expect(r.ot15).toBe(6);
    expect(r.ot2).toBe(1);
    expect(r.pay).toBe(1_122);
    expect(r.flsaPremium).toBe(77);
  });

  it('California 7th consecutive day: first 8 at 1.5x, rest at 2x', () => {
    const r = overtimeWeek(20, [8, 8, 8, 8, 8, 4, 10], 'CA');
    expect(r.seventhDay).toBe(true);
    // Day 6 pushes regular hours to 44, so 4 weekly OT hours; day 7: 8 at 1.5x, 2 at 2x.
    expect(r.regular).toBe(40);
    expect(r.ot15).toBe(12);
    expect(r.ot2).toBe(2);
  });

  it('Alaska does not count daily overtime twice', () => {
    const r = overtimeWeek(20, [10, 10, 10, 10, 10], 'AK');
    expect(r.ot15).toBe(10);
    expect(r.regular).toBe(40);
  });

  it('Nevada daily rule stops at $18.00 an hour', () => {
    expect(overtimeWeek(17.99, [10, 8, 8, 8], 'NV').ot15).toBe(2);
    const at18 = overtimeWeek(18, [10, 8, 8, 8], 'NV');
    expect(at18.applied).toBe('federal');
    expect(at18.ot15).toBe(0);
  });

  it('Colorado: whichever of daily over 12 or weekly over 40 pays more', () => {
    expect(overtimeWeek(20, [14, 14, 0, 0, 0], 'CO').ot15).toBe(4);
    expect(overtimeWeek(20, [13, 12, 12, 12], 'CO').ot15).toBe(9);
  });

  it('weekly total only applies the weekly rule', () => {
    const r = overtimeWeek(22, [0], 'CA', 47);
    expect(r.applied).toBe('federal');
    expect(r.ot15).toBe(7);
  });

  it('config: no hours is an error; 25 hours in a day is a field error', () => {
    expect(runConfig(overtimeConfig).ok).toBe(true);
    expect(runConfig(overtimeConfig, { days: [{ hours: '0' }], total: '' }).ok).toBe(false);
    const r = runConfig(overtimeConfig, { days: [{ hours: '25' }] });
    expect(r.ok === false && r.errors['days.0.hours']).toBeTruthy();
  });
});

describe('dates', () => {
  it('parses YYYY-MM-DD and rejects bad dates', () => {
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('03/15/2025')).toBeNull();
    expect(parseIsoDate('2025-13-01')).toBeNull();
    expect(d('2026-01-01').day - d('2025-01-01').day).toBe(365);
  });

  it('long-term means more than one year: the anniversary is still short-term', () => {
    expect(isLongTerm(d('2025-03-01'), d('2026-03-01'))).toBe(false);
    expect(isLongTerm(d('2025-03-01'), d('2026-03-02'))).toBe(true);
    expect(isLongTerm(d('2024-02-29'), d('2025-02-28'))).toBe(false);
    expect(isLongTerm(d('2024-02-29'), d('2025-03-01'))).toBe(true);
  });
});

describe('crypto lots and gains tax', () => {
  const lots: Lot[] = [
    { label: 'A', date: d('2024-03-15'), qty: 0.5, price: 42_000, fees: 25 },
    { label: 'B', date: d('2026-01-20'), qty: 0.4, price: 88_000, fees: 30 },
  ];
  const sale = { date: d('2026-11-15'), qty: 0.6, price: 95_000, fees: 45 };

  it('FIFO default: $26,437.50 long-term and $685 short-term', () => {
    const m = matchLots(lots, sale, 'fifo');
    expect(m.uses).not.toBeNull();
    const [a, b] = m.uses!;
    expect(a.longTerm).toBe(true);
    expect(a.gain).toBeCloseTo(26_437.5, 6);
    expect(b.longTerm).toBe(false);
    expect(b.gain).toBeCloseTo(685, 6);
    const t = gainsTax('single', 85_000, b.gain, a.gain);
    expect(t.shortTermTax).toBeCloseTo(150.7, 4);
    expect(t.longTermTax).toBeCloseTo(26_437.5 * 0.15, 4);
    expect(t.niit).toBe(0);
  });

  it('HIFO sells the expensive lot first; specific ID follows list order', () => {
    expect(matchLots(lots, sale, 'hifo').uses![0].label).toBe('B');
    expect(matchLots([lots[1], lots[0]], sale, 'specific').uses![0].label).toBe('B');
  });

  it('long-term gains fill the 0% band first', () => {
    const t = longTermGainsTax(40_000, 20_000, 'single');
    expect(t.at0).toBe(9_450);
    expect(t.at15).toBe(10_550);
  });

  it('NIIT is 3.8% of the smaller of gain or MAGI over the threshold', () => {
    expect(niit(230_000, 50_000, 'single')).toBeCloseTo(1_140, 6);
    expect(niit(190_000, 50_000, 'single')).toBe(0);
  });

  it('net loss deducts $3,000 and carries the rest', () => {
    const t = gainsTax('single', 60_000, -2_000, -5_000);
    expect(t.lossDeduction).toBe(3_000);
    expect(t.carryover).toBe(4_000);
    expect(t.federal).toBeLessThan(0);
  });

  it('lots bought after the sale do not count', () => {
    const m = matchLots(lots, { ...sale, date: d('2025-12-31') }, 'fifo');
    expect(m.uses).toBeNull();
    expect(m.available).toBe(0.5);
  });

  it('config: defaults compute; bad date and overselling are errors', () => {
    expect(runConfig(cryptoConfig).ok).toBe(true);
    const bad = runConfig(cryptoConfig, { sellDate: '11/15/2026' });
    expect(bad.ok === false && bad.errors._form).toMatch(/YYYY-MM-DD/);
    const over = runConfig(cryptoConfig, { sellQty: '5' });
    expect(over.ok === false && over.errors.sellQty).toBeTruthy();
  });
});

describe('staking rewards', () => {
  it('rewards are ordinary income at value when received', () => {
    const r = rewardsTax('single', 70_000, [
      { date: d('2026-02-01'), qty: 0.8, fmv: 2_400 },
      { date: d('2026-05-01'), qty: 0.7, fmv: 3_100 },
      { date: d('2026-08-01'), qty: 0.6, fmv: 2_800 },
    ]);
    expect(r.income).toBeCloseTo(5_770, 6);
    expect(r.tax).toBeCloseTo(5_770 * 0.22, 6);
  });

  it('no other income: rewards under the standard deduction owe nothing', () => {
    expect(rewardsTax('single', 0, [{ date: d('2026-02-01'), qty: 1, fmv: 1_000 }]).tax).toBe(0);
  });

  it('config: default total; a sale of 0 skips the sale; bad reward date is an error', () => {
    const r = runConfig(stakingConfig);
    expect(r.ok).toBe(true);
    const out = (r as { output: { hero: { value: string } } }).output;
    expect(out.hero.value).toBe('$1,522');
    expect(runConfig(stakingConfig, { sellQty: '0', sellDate: '' }).ok).toBe(true);
    const bad = runConfig(stakingConfig, { rewards: [{ date: '2026-2-1', qty: '1', fmv: '100' }] });
    expect(bad.ok).toBe(false);
  });
});
