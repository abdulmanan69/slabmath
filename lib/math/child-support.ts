/**
 * Child support math. Pure functions, no I/O.
 * Every table comes from lib/data/legal-child-support-2026.ts. Returns { kind: 'none' }
 * instead of a number for any state or fact pattern the guideline doesn't settle.
 */
import {
  FPL_ONE_PERSON,
  MS_GUIDELINES,
  NV_SCHEDULE,
  NY_CSSA,
  NY_CSSA_AMOUNTS,
  TX_GUIDELINES,
  WI_GUIDELINES,
} from '../data/legal-child-support-2026';
import { CHILD_SUPPORT_LINKS } from '../data/legal-child-support-links-2026';
import { stateName } from './legal-common';

export { stateName };

/** Percentage from a by-children array: index children-1, last entry for that many or more. */
const byKids = (arr: number[], children: number) => arr[Math.min(Math.max(children, 1), arr.length) - 1];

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

