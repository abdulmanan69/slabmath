import { fmtMoney, fmtMoney0, fmtUpTo } from '@/lib/format';
import { AK_OVERTIME_2026, CA_OVERTIME_2026, CO_OVERTIME_2026, NV_OVERTIME_2026, OVERTIME_DEDUCTION_2026 } from '@/lib/data/tax-2026-overtime';
import { overtimeWeek, type OvertimeState } from '@/lib/math/taxes-and-pay';
import type { SimpleConfig } from '../../types';

const n = (v: unknown) => Number(v);
const D = OVERTIME_DEDUCTION_2026.value;
const hrs = (h: number) => `${fmtUpTo(h, 2)} hr`;

const STATE_NOTE: Record<OvertimeState, string> = {
  federal: 'Federal FLSA rule: 1.5x for hours over 40 in the workweek. No daily overtime and no double time under federal law.',
  CA: `California: 1.5x over 8 hours a day and over 40 a week, 2x over 12 a day, and on the 7th straight workday 1.5x for the first 8 hours and 2x after. Source: ${CA_OVERTIME_2026.sourceUrl}. Alternative workweek schedules change this.`,
  AK: `Alaska: 1.5x over 8 hours a day or 40 a week, for employers with 4 or more employees. Hours paid as daily overtime don't count again toward 40. Source: AS 23.10.060.`,
  NV: `Nevada: 1.5x over 8 hours in a 24-hour period for workers paid under $${NV_OVERTIME_2026.value.dailyOnlyBelowRate}.00 an hour, and over 40 a week for everyone. Days here are treated as 24-hour periods.`,
  CO: `Colorado (COMPS Order #40): 1.5x over 40 a week, over 12 in a workday or over 12 consecutive hours, whichever pays more. Shifts that cross midnight can add consecutive-hours overtime this doesn't see.`,
};

const DAY_DEFAULTS = ['8', '10', '8', '13', '8', '0', '0'];

const config: SimpleConfig = {
  title: 'Overtime pay',
  fields: [
    { kind: 'number', id: 'rate', label: 'Regular hourly rate', prefix: '$', default: '22', rule: 'positive', max: 10_000 },
    {
      kind: 'select',
      id: 'state',
      label: 'State rule',
      default: 'CA',
      options: [
        { value: 'federal', label: 'Federal FLSA (every other state)' },
        { value: 'CA', label: 'California (daily overtime and double time)' },
        { value: 'AK', label: 'Alaska (daily overtime over 8)' },
        { value: 'CO', label: 'Colorado (over 12 a day or 40 a week)' },
        { value: 'NV', label: 'Nevada (daily overtime under $18.00/hr)' },
      ],
    },
    {
      kind: 'rows',
      id: 'days',
      label: 'Hours worked each day',
      itemLabel: 'Day',
      fields: [{ kind: 'number', id: 'hours', label: 'Hours worked', unit: 'hr', unitSpoken: 'hours', default: '0', rule: 'nonneg', max: 24 }],
      default: DAY_DEFAULTS.map((h) => ({ hours: h })),
      minRows: 1,
      maxRows: 7,
      hint: 'Day 1 is the first day of your workweek. Enter 0 for days off. Seven days with hours triggers California\'s 7th-day rule.',
    },
    {
      kind: 'number',
      id: 'total',
      label: 'Or: total hours for the week',
      unit: 'hr',
      unitSpoken: 'hours',
      default: '',
      rule: 'nonneg',
      max: 168,
      optionalAs: 0,
      hint: 'Fill this in to skip the days. Only the 40-hour weekly rule can apply to a total.',
    },
  ],
  compute: (v) => {
    const rate = n(v.rate);
    const state = v.state as OvertimeState;
    const days = (v.days as Record<string, number | string>[]).map((d) => Number(d.hours));
    const total = n(v.total);
    if (total === 0 && days.every((h) => h === 0)) return { error: 'Enter the hours you worked, by day or as a weekly total.', field: 'total' };
    const r = overtimeWeek(rate, days, state, total);
    const notes: string[] = [];
    if (total > 0) notes.push('Weekly total entered, so only the 40-hour weekly rule is applied. Enter hours by day to get daily overtime.');
    if (state === 'NV' && r.applied === 'federal' && total === 0) {
      notes.push(`At ${fmtMoney(rate)} an hour you're at or above $${NV_OVERTIME_2026.value.dailyOnlyBelowRate}.00, so Nevada's daily rule doesn't apply. Weekly overtime over 40 still does.`);
    }
    notes.push(STATE_NOTE[total > 0 ? 'federal' : state]);
    if (state === 'AK') notes.push(`Alaska's rule exempts employers with fewer than ${AK_OVERTIME_2026.value.minEmployees} employees.`);
    if (state === 'CO') notes.push(`Colorado daily threshold: over ${CO_OVERTIME_2026.value.dailyOver} hours.`);
    if (r.flsaPremium > 0) {
      notes.push(
        `Federal 2026 deduction: only the half-time premium on hours over 40 a week counts, ${fmtMoney(r.flsaPremium)} this week. The cap is ${fmtMoney0(D.max)} a year (${fmtMoney0(D.maxJoint)} joint), phasing out over ${fmtMoney0(D.phaseOutStart)} MAGI (${fmtMoney0(D.phaseOutStartJoint)} joint), for ${D.firstYear} to ${D.lastYear}.`,
      );
    }
    const extra = r.pay - r.federalPay;
    return {
      hero: { label: 'Gross pay this week', value: fmtMoney(r.pay) },
      stats: [
        { label: 'Regular hours', value: hrs(r.regular), sub: `${fmtMoney(r.regularPay)} at ${fmtMoney(rate)}` },
        { label: 'Overtime at 1.5x', value: hrs(r.ot15), sub: `${fmtMoney(rate * 1.5)} an hour`, highlight: true },
        { label: 'Double time at 2x', value: hrs(r.ot2), sub: `${fmtMoney(rate * 2)} an hour` },
        { label: 'Overtime pay', value: fmtMoney(r.overtimePay), sub: `on ${hrs(r.total)} worked` },
        { label: 'Federal-rule pay', value: fmtMoney(r.federalPay), sub: extra > 0.005 ? `state rule adds ${fmtMoney(extra)}` : 'same as the rule applied' },
        { label: 'FLSA premium (deduction base)', value: fmtMoney(r.flsaPremium), sub: 'half-time on hours over 40' },
      ],
      summary: `${hrs(r.total)} at ${fmtMoney(rate)} pays ${fmtMoney(r.pay)} gross: ${hrs(r.regular)} regular, ${hrs(r.ot15)} at time and a half${r.ot2 > 0 ? ` and ${hrs(r.ot2)} at double time` : ''}.${r.seventhDay ? ' The 7th-day rule applied.' : ''}`,
      notes,
    };
  },
};

export default config;
