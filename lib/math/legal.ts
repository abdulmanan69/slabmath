/**
 * Severance, child support and alimony math. Pure functions, no I/O.
 * Every rate, cap and table comes from lib/data/legal-*-2026.ts.
 * Child support and alimony return { kind: 'none' } instead of a number for
 * any state or fact pattern the statute doesn't settle with a formula.
 */
import {
  FICA_2026,
  SUPPLEMENTAL_WITHHOLDING,
} from '../data/legal-severance-2026';
import {
  FPL_ONE_PERSON,
  MS_GUIDELINES,
  NV_SCHEDULE,
  NY_CSSA,
  NY_CSSA_AMOUNTS,
  TX_GUIDELINES,
  WI_GUIDELINES,
} from '../data/legal-child-support-2026';
import { CO_GUIDELINES, CO_TERM_TABLE, FL_ALIMONY, IL_GUIDELINES, MA_ALIMONY, TX_MAINTENANCE } from '../data/legal-alimony-2026';
import { ALIMONY_STATUTES, CHILD_SUPPORT_LINKS, STATES } from '../data/legal-state-links-2026';

export const stateName = (code: string) => STATES.find((s) => s.code === code)?.name ?? code;

/** Percentage from a by-children array: index children-1, last entry for that many or more. */
const byKids = (arr: number[], children: number) => arr[Math.min(Math.max(children, 1), arr.length) - 1];

/* ============================== Severance ============================== */

export type PartialYears = 'prorate' | 'down' | 'up';

export interface SeveranceInput {
  annualPay: number;
  years: number;
  weeksPerYear: number;
  partial: PartialYears;
  minWeeks: number;
  /** 0 = no cap */
  maxWeeks: number;
  ptoHours: number;
  benefitMonths: number;
  benefitMonthly: number;
  /** Wages this employer already paid you this calendar year. */
  ytdWages: number;
  stateRatePct: number;
}

export interface Withholding {
  federal: number;
  socialSecurity: number;
  medicare: number;
  additionalMedicare: number;
  state: number;
  total: number;
}

export interface SeveranceResult {
  creditedYears: number;
  formulaWeeks: number;
  weeks: number;
  limitedBy: 'min' | 'max' | null;
  weeklyPay: number;
  hourlyPay: number;
  severancePay: number;
  ptoPay: number;
  cashTotal: number;
  benefitsValue: number;
  packageValue: number;
  withholding: Withholding;
  netCash: number;
}

/** Hours in a full-time work year (40 x 52), used to turn salary into an hourly PTO rate. */
export const WORK_HOURS_PER_YEAR = 2080;

export function creditedYears(years: number, partial: PartialYears): number {
  if (partial === 'down') return Math.floor(years + 1e-9);
  if (partial === 'up') return Math.ceil(years - 1e-9);
  return years;
}

export function severanceWeeks(
  years: number,
  weeksPerYear: number,
  partial: PartialYears,
  minWeeks: number,
  maxWeeks: number,
): { credited: number; formula: number; weeks: number; limitedBy: 'min' | 'max' | null } {
  const credited = creditedYears(years, partial);
  const formula = credited * weeksPerYear;
  if (maxWeeks > 0 && formula > maxWeeks) return { credited, formula, weeks: maxWeeks, limitedBy: 'max' };
  if (formula < minWeeks) return { credited, formula, weeks: minWeeks, limitedBy: 'min' };
  return { credited, formula, weeks: formula, limitedBy: null };
}

/**
 * Withholding on a supplemental payment under IRS Pub. 15 (2026), flat-rate method.
 * Assumes no other supplemental wages earlier this year (the $1 million test counts them all).
 */
export function supplementalWithholding(amount: number, ytdWages: number, stateRatePct: number): Withholding {
  const S = SUPPLEMENTAL_WITHHOLDING.value;
  const F = FICA_2026.value;
  const federal = Math.min(amount, S.millionThreshold) * S.flatRate + Math.max(0, amount - S.millionThreshold) * S.overMillionRate;
  const ssRoom = Math.max(0, F.socialSecurityWageBase - ytdWages);
  const socialSecurity = Math.min(amount, ssRoom) * F.socialSecurityRate;
  const medicare = amount * F.medicareRate;
  const over = Math.max(0, ytdWages + amount - Math.max(F.additionalMedicareThreshold, ytdWages));
  const additionalMedicare = over * F.additionalMedicareRate;
  const state = (amount * stateRatePct) / 100;
  return { federal, socialSecurity, medicare, additionalMedicare, state, total: federal + socialSecurity + medicare + additionalMedicare + state };
}

export function severance(i: SeveranceInput): SeveranceResult | { error: string; field: string } {
  if (i.maxWeeks > 0 && i.minWeeks > i.maxWeeks) {
    return { error: 'Minimum weeks is higher than the maximum. Lower the minimum or raise the cap.', field: 'maxWeeks' };
  }
  const w = severanceWeeks(i.years, i.weeksPerYear, i.partial, i.minWeeks, i.maxWeeks);
  const weeklyPay = i.annualPay / 52;
  const hourlyPay = i.annualPay / WORK_HOURS_PER_YEAR;
  const severancePay = w.weeks * weeklyPay;
  const ptoPay = i.ptoHours * hourlyPay;
  const cashTotal = severancePay + ptoPay;
  const benefitsValue = i.benefitMonths * i.benefitMonthly;
  const withholding = supplementalWithholding(cashTotal, i.ytdWages, i.stateRatePct);
  return {
    creditedYears: w.credited,
    formulaWeeks: w.formula,
    weeks: w.weeks,
    limitedBy: w.limitedBy,
    weeklyPay,
    hourlyPay,
    severancePay,
    ptoPay,
    cashTotal,
    benefitsValue,
    packageValue: cashTotal + benefitsValue,
    withholding,
    netCash: cashTotal - withholding.total,
  };
}

/* ============================ Child support ============================ */

export const CS_SUPPORTED = ['TX', 'NY', 'NV', 'MS', 'WI'] as const;
export type CsState = (typeof CS_SUPPORTED)[number];
export const isCsSupported = (s: string): s is CsState => (CS_SUPPORTED as readonly string[]).includes(s);

export interface ChildSupportInput {
  state: string;
  children: number;
  /** Annual income, as the selected state defines it. */
  yourIncome: number;
  otherIncome: number;
  /** Overnights per year the children spend with you. */
  yourNights: number;
  /** Other children the paying parent has a legal duty to support. */
  otherChildren: number;
}

export type ChildSupportResult =
  | {
      kind: 'amount';
      payer: 'you' | 'other';
      monthly: number;
      method: string;
      /** Monthly income the formula used for the paying parent, or null for offset methods. */
      incomeUsedMonthly: number | null;
      extra: { label: string; value: number; unit: 'pct' | 'money'; sub?: string }[];
      notes: string[];
    }
  | { kind: 'none'; title: string; reason: string; link: { url: string; label: string }; notes: string[] };

const csLink = (code: string) => {
  const l = CHILD_SUPPORT_LINKS[code];
  return { url: l.sourceUrl, label: l.value.label };
};

/** Exactly equal time: 182 or 183 of 365 nights. */
export const isEqualTime = (nights: number) => Math.abs(2 * nights - 365) <= 1;

/**
 * Texas, Tex. Fam. Code 154.125-154.128. netMonthly = obligor's monthly net resources.
 * Children in another household use the 154.128 credit method (same result as the 154.129 table).
 */
export function txSupport(netMonthly: number, children: number, otherChildren = 0) {
  const G = TX_GUIDELINES.value;
  const low = netMonthly < G.lowIncomeBelowMonthly;
  const schedule = low ? G.lowIncome : G.standard;
  const base = Math.min(netMonthly, G.capMonthly);
  let adjusted = base;
  if (otherChildren > 0) {
    const total = children + otherChildren;
    const allInOne = byKids(schedule, total) * base;
    const credit = (allInOne / total) * otherChildren;
    adjusted = base - credit;
  }
  const monthly = byKids(schedule, children) * adjusted;
  return { monthly, base, adjusted, low, aboveCap: netMonthly > G.capMonthly, effectivePct: base > 0 ? monthly / base : 0 };
}

/** New York CSSA, FCA 413(1)(c)-(d). Annual CSSA incomes. */
export function nySupport(ncpAnnual: number, cpAnnual: number, children: number) {
  const A = NY_CSSA_AMOUNTS.value;
  const pct = byKids(NY_CSSA.value.pct, children);
  const combined = ncpAnnual + cpAnnual;
  const share = combined > 0 ? ncpAnnual / combined : 0;
  const capped = Math.min(combined, A.combinedIncomeCap);
  const basic = capped * pct * share;
  const allIncome = combined * pct * share;
  let annual = basic;
  let rule: 'none' | 'reserve' | 'poverty' = 'none';
  const left = ncpAnnual - basic;
  if (left < A.povertyGuideline) {
    annual = A.minAnnualBelowPoverty;
    rule = 'poverty';
  } else if (left < A.selfSupportReserve) {
    annual = Math.max(A.minAnnualBelowReserve, ncpAnnual - A.selfSupportReserve);
    rule = 'reserve';
  }
  return { annual, basic, allIncome, share, pct, combined, aboveCap: combined > A.combinedIncomeCap, rule };
}

/** Nevada NAC 425.140 base obligation on monthly gross income. */
export function nvObligation(grossMonthly: number, children: number): number {
  const S = NV_SCHEDULE.value;
  const k = Math.max(1, children);
  const base = S.rates[Math.min(k, 4) - 1];
  const extra = Math.max(0, k - 4);
  const r = base.map((x, i) => x + extra * S.perExtraChild[i]);
  const [b1, b2] = S.breaks;
  const t1 = Math.min(grossMonthly, b1);
  const t2 = Math.max(0, Math.min(grossMonthly, b2) - b1);
  const t3 = Math.max(0, grossMonthly - b2);
  return t1 * r[0] + t2 * r[1] + t3 * r[2];
}

/** Mississippi 43-19-101 on monthly adjusted gross income. */
export const msObligation = (agiMonthly: number, children: number) => agiMonthly * byKids(MS_GUIDELINES.value.pct, children);

/** Wisconsin monthly income below this uses the low-income payer table (150% of the 2026 poverty guideline). */
export const wiLowIncomeMonthly = () => (FPL_ONE_PERSON.value * WI_GUIDELINES.value.lowIncomeFplMultiple) / 12;

/** Wisconsin percentage standard, plus the high-income tiers when income tops $7,000 a month. */
export function wiStandard(monthly: number, children: number) {
  const W = WI_GUIDELINES.value;
  const p = byKids(W.pct, children);
  const flat = monthly * p;
  if (monthly <= W.highFirstMonthly) return { monthly: flat, flat, high: false };
  const tiered =
    W.highFirstMonthly * p +
    (Math.min(monthly, W.highSecondMonthly) - W.highFirstMonthly) * byKids(W.highMid, children) +
    Math.max(0, monthly - W.highSecondMonthly) * byKids(W.highTop, children);
  return { monthly: tiered, flat, high: true };
}

/** Wisconsin shared placement: income x % x 150% x other parent's share of time, offset. Positive = A pays B. */
export function wiShared(incomeA: number, incomeB: number, nightsA: number, children: number): number {
  const W = WI_GUIDELINES.value;
  const p = byKids(W.pct, children);
  const shareA = nightsA / 365;
  const a = incomeA * p * W.sharedMultiplier * (1 - shareA);
  const b = incomeB * p * W.sharedMultiplier * shareA;
  return a - b;
}

function otherChildrenNote(state: CsState, n: number): string[] {
  if (n <= 0) return [];
  switch (state) {
    case 'TX':
      return [`Uses the Texas multiple-household credit for ${n} other ${n === 1 ? 'child' : 'children'} (Tex. Fam. Code 154.128).`];
    case 'NY':
      return ['New York subtracts support you actually pay for other children under an order or written agreement. Take it out of the income you entered (FCA 413(1)(b)(5)(vii)).'];
    case 'MS':
      return ['Mississippi subtracts court-ordered support for other children from income, and the court may subtract an amount for children living with you (43-19-101(3)(c)-(d)). Take it out of the income you entered.'];
    case 'WI':
      return ['Wisconsin’s serial-family rule takes the support you already owe for earlier children out of income first. Subtract it from the income you entered.'];
    case 'NV':
      return ['Nevada doesn’t build other children into the formula. The court may adjust for support of others (NAC 425.150(1)(b)).'];
  }
}

/**
 * Nevada: we only treat a schedule as primary custody when the parent with less
 * time has under 25% of nights (92). Anything between that and exactly equal is
 * left to the court's joint-custody call. A product rule, not a statutory figure.
 */
const NV_CLEARLY_PRIMARY_BELOW = 92;

const COMMON_NOTE = 'Base support only. Health insurance, child care and other add-ons are set separately.';

export function childSupport(i: ChildSupportInput): ChildSupportResult {
  const name = stateName(i.state);
  if (!isCsSupported(i.state)) {
    return {
      kind: 'none',
      title: 'Use the official calculator',
      reason: `${name}’s guideline uses its own schedule and worksheet, and we only show a number where we can match the statute exactly. Run your numbers in ${name}’s official tool.`,
      link: csLink(i.state),
      notes: [],
    };
  }
  const state = i.state;
  const equal = isEqualTime(i.yourNights);
  const youPay = i.yourNights < 365 - i.yourNights;
  const payerIncome = youPay ? i.yourIncome : i.otherIncome;
  const payeeIncome = youPay ? i.otherIncome : i.yourIncome;
  const payer: 'you' | 'other' = youPay ? 'you' : 'other';
  const minNights = Math.min(i.yourNights, 365 - i.yourNights);
  const others = otherChildrenNote(state, i.otherChildren);
  const none = (reason: string, notes: string[] = []): ChildSupportResult => ({
    kind: 'none',
    title: 'Not set by formula',
    reason,
    link: csLink(state),
    notes,
  });

  if (state === 'TX') {
    if (equal) return none('With exactly equal time, Texas law doesn’t say which parent pays. The court decides and can depart from the guideline.');
    const r = txSupport(payerIncome / 12, i.children, i.otherChildren);
    const notes = [
      'Texas applies the percentage to net resources: gross income minus Social Security, Medicare, federal income tax as a single filer, state income tax, union dues and the child’s health and dental insurance (Tex. Fam. Code 154.062).',
      ...others,
    ];
    if (r.aboveCap) notes.push(`Net resources over $${TX_GUIDELINES.value.capMonthly.toLocaleString('en-US')} a month: the guideline stops at the cap, and the court may add more for the child’s proven needs (154.126).`);
    if (r.low) notes.push('Monthly net resources under $1,000, so the Texas low-income schedule applies (154.125(c)).');
    if (i.children >= 6) notes.push('Six or more children: Texas says not less than the five-child amount, so this is the floor.');
    notes.push('Possession time isn’t in the Texas formula. The court can depart from the guideline under 154.123.', COMMON_NOTE);
    return {
      kind: 'amount',
      payer,
      monthly: r.monthly,
      method: r.low ? 'Texas low-income schedule' : 'Texas guideline percentage',
      incomeUsedMonthly: r.base,
      extra: [{ label: 'Effective rate', unit: 'pct', value: r.effectivePct * 100, sub: 'of capped net resources' }],
      notes,
    };
  }

  if (state === 'NY') {
    if (equal) return none('With exactly equal time, a New York court first decides which parent counts as noncustodial. We don’t guess that.');
    const r = nySupport(payerIncome, payeeIncome, i.children);
    const notes = [
      'New York income is gross income minus FICA actually paid, New York City or Yonkers income tax, and support or maintenance actually paid to others (FCA 413(1)(b)(5)).',
      ...others,
    ];
    if (r.aboveCap) notes.push(`Combined income over $${NY_CSSA_AMOUNTS.value.combinedIncomeCap.toLocaleString('en-US')}: the court may apply the percentage to the excess or use the statutory factors.`);
    if (r.rule === 'poverty') notes.push('Paying parent would fall below the 2026 poverty guideline ($15,960), so the order is $25 a month.');
    if (r.rule === 'reserve') notes.push('Paying parent would fall below the 2026 self-support reserve ($21,546), so the order is the greater of $50 a month or income minus the reserve.');
    if (i.children >= 5) notes.push('Five or more children: New York says no less than 35%, so this is the floor.');
    notes.push(COMMON_NOTE);
    return {
      kind: 'amount',
      payer,
      monthly: r.annual / 12,
      method: 'New York CSSA, prorated share',
      incomeUsedMonthly: payerIncome / 12,
      extra: [
        { label: 'Paying parent’s share', unit: 'pct', value: r.share * 100, sub: 'of combined parental income' },
        ...(r.aboveCap ? [{ label: 'If the % runs on all income', unit: 'money' as const, value: r.allIncome / 12, sub: 'per month, court’s choice' }] : []),
      ],
      notes,
    };
  }

  if (state === 'NV') {
    const nvNotes = [
      'Nevada uses monthly gross income. If the court finds your total economic circumstances limit your ability to pay, it uses the low-income schedule the state courts publish each year instead (NAC 425.145).',
      ...others,
      COMMON_NOTE,
    ];
    if (equal) {
      const you = nvObligation(i.yourIncome / 12, i.children);
      const them = nvObligation(i.otherIncome / 12, i.children);
      return {
        kind: 'amount',
        payer: you >= them ? 'you' : 'other',
        monthly: Math.abs(you - them),
        method: 'Nevada joint custody offset (NAC 425.115)',
        incomeUsedMonthly: null,
        extra: [
          { label: 'Your obligation', unit: 'money', value: you, sub: 'per month before offset' },
          { label: 'Other parent’s obligation', unit: 'money', value: them, sub: 'per month before offset' },
        ],
        notes: nvNotes,
      };
    }
    if (minNights >= NV_CLEARLY_PRIMARY_BELOW) {
      return none('Nevada offsets both parents’ obligations under joint physical custody (NAC 425.115). Whether this schedule counts as joint custody is for the court, so we only show a number for clearly one-sided or exactly equal time.');
    }
    return {
      kind: 'amount',
      payer,
      monthly: nvObligation(payerIncome / 12, i.children),
      method: 'Nevada NAC 425.140 schedule',
      incomeUsedMonthly: payerIncome / 12,
      extra: [],
      notes: nvNotes,
    };
  }

  if (state === 'MS') {
    const M = MS_GUIDELINES.value;
    const notes = [
      'Mississippi uses adjusted gross income: gross income minus federal, state and local taxes, Social Security and mandatory retirement contributions (43-19-101(3)).',
      ...others,
    ];
    if (equal) {
      const you = msObligation(i.yourIncome / 12, i.children);
      const them = msObligation(i.otherIncome / 12, i.children);
      notes.push('Equal parenting time: each parent is figured as the payer and the higher earner pays the difference (Miss. Code 93-5-24, as amended July 1, 2026).', COMMON_NOTE);
      return {
        kind: 'amount',
        payer: i.yourIncome >= i.otherIncome ? 'you' : 'other',
        monthly: Math.abs(you - them),
        method: 'Mississippi equal-time offset',
        incomeUsedMonthly: null,
        extra: [
          { label: 'Your award as payer', unit: 'money', value: you, sub: 'per month before offset' },
          { label: 'Other parent’s award as payer', unit: 'money', value: them, sub: 'per month before offset' },
        ],
        notes,
      };
    }
    if (payerIncome > M.findingAboveAnnual || payerIncome < M.findingBelowAnnual) {
      notes.push('Adjusted gross income over $100,000 or under $10,000 a year: the court must make a written finding on whether the guideline is reasonable (43-19-101(4)).');
    }
    notes.push('The court can depart from the percentage with a written finding (43-19-103).', COMMON_NOTE);
    return {
      kind: 'amount',
      payer,
      monthly: msObligation(payerIncome / 12, i.children),
      method: 'Mississippi guideline percentage',
      incomeUsedMonthly: payerIncome / 12,
      extra: [],
      notes,
    };
  }

  // Wisconsin
  const W = WI_GUIDELINES.value;
  const lowCut = wiLowIncomeMonthly();
  const wiIncomeNote = 'Wisconsin uses gross income from all sources (DCF 150).';
  if (minNights >= W.sharedMinNights) {
    const a = i.yourIncome / 12;
    const b = i.otherIncome / 12;
    if (Math.min(a, b) < lowCut || Math.max(a, b) > W.highFirstMonthly) {
      return none(
        'Shared placement with a parent under the low-income line or over $7,000 a month can combine with Wisconsin’s low- or high-income rules. That combination needs the official worksheet.',
      );
    }
    const net = wiShared(a, b, i.yourNights, i.children);
    return {
      kind: 'amount',
      payer: net >= 0 ? 'you' : 'other',
      monthly: Math.abs(net),
      method: 'Wisconsin shared-placement formula',
      incomeUsedMonthly: null,
      extra: [{ label: 'Your share of placement', unit: 'pct', value: (i.yourNights / 365) * 100, sub: `${i.yourNights} of 365 nights` }],
      notes: [
        wiIncomeNote,
        'Shared placement: both parents have at least 25% (92 nights). The court also splits the child’s variable costs, like child care and activities, by placement.',
        ...others,
        COMMON_NOTE,
      ],
    };
  }
  const m = payerIncome / 12;
  if (m < lowCut) {
    return none(
      `Paying parent’s income is under $${Math.round(lowCut).toLocaleString('en-US')} a month (150% of the 2026 poverty guideline), where Wisconsin’s low-income payer table may apply. Use DCF’s low-income calculator.`,
    );
  }
  const r = wiStandard(m, i.children);
  const notes = [wiIncomeNote, ...others];
  if (r.high) notes.push('Income over $7,000 a month: the court may use the high-income tiers shown, or the straight percentage on all income.');
  notes.push(COMMON_NOTE);
  return {
    kind: 'amount',
    payer,
    monthly: r.monthly,
    method: r.high ? 'Wisconsin high-income payer tiers' : 'Wisconsin percentage standard',
    incomeUsedMonthly: m,
    extra: r.high ? [{ label: 'Straight percentage', unit: 'money', value: r.flat, sub: 'per month on all income' }] : [],
    notes,
  };
}

/* =============================== Alimony =============================== */

export const AL_SUPPORTED = ['IL', 'CO', 'TX', 'MA', 'FL'] as const;

export interface AlimonyInput {
  state: string;
  higherGross: number;
  lowerGross: number;
  higherNet: number;
  lowerNet: number;
  years: number;
  months: number;
  /** Illinois: payer already owes child support or maintenance from a prior relationship. */
  priorSupport: boolean;
}

export type AlimonyResult =
  | {
      kind: 'formula' | 'cap';
      /** formula: the guideline amount. cap: the most the statute allows. */
      monthly: number;
      /** Massachusetts gives a 30-35% range: the low end. */
      monthlyLow?: number;
      /** Months of payments (formula) or the most allowed (cap). null = no fixed limit. */
      termMonths: number | null;
      termText: string;
      method: string;
      notes: string[];
    }
  | { kind: 'none'; title: string; reason: string; link: { url: string; label: string }; termText?: string; notes: string[] };

const alLink = (code: string) => {
  const l = ALIMONY_STATUTES[code];
  return { url: l.sourceUrl, label: l.value.label };
};

const fmtTerm = (m: number) => {
  const r = Math.round(m * 10) / 10;
  return `${r.toLocaleString('en-US', { maximumFractionDigits: 1 })} months (${(r / 12).toLocaleString('en-US', { maximumFractionDigits: 2 })} years)`;
};

/** Illinois duration factor for a marriage length in years (750 ILCS 5/504(b-1)(1)(B)); null at 20+ years. */
export function ilDurationFactor(lengthYears: number): number | null {
  if (lengthYears >= 20) return null;
  return IL_GUIDELINES.value.durationFactors[Math.floor(lengthYears + 1e-9)];
}

/** Illinois guideline maintenance, annual, on net incomes. */
export function ilAmount(payorNet: number, payeeNet: number): number {
  const G = IL_GUIDELINES.value;
  const raw = payorNet * G.payorShare - payeeNet * G.payeeShare;
  const cap = G.combinedNetCap * (payorNet + payeeNet) - payeeNet;
  return Math.max(0, Math.min(raw, cap));
}

/** Colorado advisory term in months for 36-240 months of marriage; null outside the table. */
export function coTerm(marriageMonths: number): number | null {
  const G = CO_GUIDELINES.value;
  const m = Math.floor(marriageMonths);
  if (m < G.minMonths || m > G.maxTableMonths) return null;
  return CO_TERM_TABLE.value[m - G.minMonths];
}

/** Colorado advisory amount, monthly, for a non-deductible order. */
export function coAmount(higherMonthly: number, lowerMonthly: number): number {
  const G = CO_GUIDELINES.value;
  const combined = higherMonthly + lowerMonthly;
  const f = Math.max(0, G.combinedShare * combined - lowerMonthly);
  return f * (combined <= G.lowFactorMaxMonthly ? G.nonDeductibleLowFactor : G.nonDeductibleHighFactor);
}

/** Texas maximum length in years by marriage length, 8.054(a)(1). */
export function txMaxYears(lengthYears: number): { years: number | null; text: string } {
  const L = TX_MAINTENANCE.value.yearsLimits;
  if (lengthYears < 10) {
    return { years: null, text: 'Under 10 years married: only with a family-violence conviction (5-year limit) or a disability (no fixed limit)' };
  }
  if (lengthYears === 20) return { years: L.under30, text: 'Up to 7 years (at exactly 20 years the 5-year and 7-year ranges overlap)' };
  if (lengthYears === 30) return { years: L.atLeast30, text: 'Up to 10 years (at exactly 30 years the 7-year and 10-year ranges overlap)' };
  if (lengthYears < 20) return { years: L.under20, text: 'Up to 5 years' };
  if (lengthYears < 30) return { years: L.under30, text: 'Up to 7 years' };
  return { years: L.atLeast30, text: 'Up to 10 years' };
}

/** Massachusetts general term alimony length limit in months, ch. 208 s. 49(b); null past 20 years (indefinite allowed). */
export function maMaxMonths(marriageMonths: number): number | null {
  const band = MA_ALIMONY.value.durationBands.find((b) => marriageMonths <= b.upToMonths);
  return band ? marriageMonths * band.pct : null;
}

/** Florida durational alimony length cap share, 61.08(8)(b). */
export function flTermShare(lengthYears: number): number {
  const F = FL_ALIMONY.value;
  if (lengthYears >= F.longFromYears) return F.longPct;
  if (lengthYears >= F.moderateFromYears) return F.moderatePct;
  return F.shortPct;
}

export function alimony(i: AlimonyInput): AlimonyResult | { error: string; field: string } {
  if (i.lowerGross > i.higherGross) return { error: 'The lower earner’s gross income is above the higher earner’s. Swap them.', field: 'lowerGross' };
  // Only Illinois and Florida use net income, so only they check it.
  if (i.state === 'IL' || i.state === 'FL') {
    if (i.higherNet > i.higherGross) return { error: 'Net income can’t be more than gross income.', field: 'higherNet' };
    if (i.lowerNet > i.lowerGross) return { error: 'Net income can’t be more than gross income.', field: 'lowerNet' };
  }
  const totalMonths = i.years * 12 + i.months;
  const lengthYears = totalMonths / 12;
  const name = stateName(i.state);
  const none = (title: string, reason: string, notes: string[] = [], termText?: string): AlimonyResult => ({
    kind: 'none',
    title,
    reason,
    link: alLink(i.state),
    notes,
    termText,
  });

  switch (i.state) {
    case 'IL': {
      const G = IL_GUIDELINES.value;
      if (i.higherGross + i.lowerGross >= G.combinedGrossBelow) {
        return none('Court sets it from factors', 'Combined gross income is $500,000 or more, so the Illinois guidelines don’t apply. The court sets maintenance from the factors in 750 ILCS 5/504(a).');
      }
      if (i.priorSupport) {
        return none('Court sets it from factors', 'The payer already owes support from a prior relationship, so the Illinois guidelines don’t apply. The court uses the 504(a) factors.');
      }
      const annual = ilAmount(i.higherNet, i.lowerNet);
      const factor = ilDurationFactor(lengthYears);
      const termMonths = factor === null ? null : totalMonths * factor;
      return {
        kind: 'formula',
        monthly: annual / 12,
        termMonths,
        termText:
          termMonths === null
            ? `Equal to the marriage (${totalMonths} months) or indefinite, court’s choice`
            : `${fmtTerm(termMonths)}, length × ${factor!.toFixed(2)}`,
        method: '33⅓% of payer net minus 25% of recipient net, capped at 40% of combined net',
        notes: [
          'The court first decides whether maintenance is appropriate at all. Only then does the guideline apply.',
          'Marriage length runs to the date the divorce was filed. Temporary maintenance already paid may count toward the term.',
          'If guideline maintenance plus child support would top 50% of the payer’s net income, the court may go off-guideline.',
        ],
      };
    }
    case 'CO': {
      const G = CO_GUIDELINES.value;
      if (totalMonths < G.minMonths) {
        return none('No advisory guideline', 'Colorado’s advisory guideline starts at 3 years of marriage. The court can still award maintenance in a shorter marriage when the property split isn’t enough (C.R.S. 14-10-114(3)(h)).');
      }
      const term = coTerm(totalMonths);
      const termText = term === null ? 'At least 120 months (the 20-year term) or indefinite, court’s choice' : `${term} months`;
      if (i.higherGross + i.lowerGross > G.combinedAnnualMax) {
        return none(
          'Amount set from factors',
          'Combined income is over $240,000, so Colorado’s amount formula doesn’t apply. The court sets the amount from the 14-10-114(3)(c) factors and may still use the advisory term.',
          [],
          termText,
        );
      }
      return {
        kind: 'formula',
        monthly: coAmount(i.higherGross / 12, i.lowerGross / 12),
        termMonths: term,
        termText,
        method: '40% of combined income minus the lower income, reduced for a non-deductible order',
        notes: [
          'Colorado’s guideline is advisory. It creates no presumption, and the court has full discretion (14-10-114(3)(e)).',
          'Uses each spouse’s adjusted gross income and assumes a new order that isn’t federally deductible, the rule for divorces after 2018 (IRS Topic 452).',
          'Marriage length is counted in whole months to the decree.',
        ],
      };
    }
    case 'TX': {
      const T = TX_MAINTENANCE.value;
      const cap = Math.min(T.maxMonthly, (T.maxShareOfGross * i.higherGross) / 12);
      const d = txMaxYears(lengthYears);
      return {
        kind: 'cap',
        monthly: cap,
        termMonths: d.years === null ? null : d.years * 12,
        termText: d.text,
        method: 'Lesser of $5,000 or 20% of the payer’s average monthly gross income',
        notes: [
          'This is the ceiling, not an award. Texas allows maintenance only if the spouse asking lacks enough property for minimum reasonable needs and meets a 8.051 ground: 10+ years married and unable to earn enough, a disability, care of a disabled child, or a family-violence conviction.',
          'The court must keep it to the shortest reasonable period that lets the spouse become self-supporting (8.054(a)(2)).',
        ],
      };
    }
    case 'MA': {
      const M = MA_ALIMONY.value;
      const diff = Math.max(0, i.higherGross - i.lowerGross);
      const max = maMaxMonths(totalMonths);
      return {
        kind: 'cap',
        monthly: (diff * M.shareHigh) / 12,
        monthlyLow: (diff * M.shareLow) / 12,
        termMonths: max,
        termText: max === null ? 'No fixed limit: over 20 years married, the court may order indefinite alimony' : fmtTerm(max),
        method: '30% to 35% of the gross income difference, or the recipient’s need if less',
        notes: [
          'General term alimony. The court can deviate from amount and length limits with written findings (ch. 208, s. 53(e)).',
          'Income the court already used to set child support is left out of the alimony math (s. 53(c)).',
          'General term alimony ends when the payer reaches full retirement age unless the court finds good cause (s. 49(f)).',
        ],
      };
    }
    case 'FL': {
      const F = FL_ALIMONY.value;
      if (lengthYears < F.minYears) {
        return none('No durational alimony', 'Florida bars durational alimony after a marriage under 3 years. Bridge-the-gap (up to 2 years) or rehabilitative alimony (up to 5 years) can still apply (Fla. Stat. 61.08).');
      }
      const share = flTermShare(lengthYears);
      const max = totalMonths * share;
      return {
        kind: 'cap',
        monthly: (F.netShare * Math.max(0, i.higherNet - i.lowerNet)) / 12,
        termMonths: max,
        termText: `${fmtTerm(max)}, ${Math.round(share * 100)}% of the marriage`,
        method: '35% of the difference in net incomes, or reasonable need if less',
        notes: [
          'Durational alimony. The court first finds actual need and ability to pay (61.08(2)).',
          'Marriage length runs from the wedding to the filing date. Exceptional circumstances can extend the term on clear and convincing evidence.',
        ],
      };
    }
    case 'NY':
      return none(
        'Use the court worksheet',
        'New York has a statutory formula (DRL 236(B)(6)), but its payer income cap resets every two years and we couldn’t confirm the March 2026 figure from an official source. Use the court’s Maintenance Guidelines Worksheet.',
      );
    default:
      return none(
        'Court weighs factors',
        `${name} has no alimony formula in its statute. The judge weighs factors like marriage length, each spouse’s income and earning ability, and need. See ${alLink(i.state).label}.`,
      );
  }
}
