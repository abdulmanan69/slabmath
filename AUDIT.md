# AUDIT — pre-extension, 2026-11-27

This audit was done before any extension work. **Nothing has been built.** I'm waiting for a go.

## 0. The spec and the repo disagree

The extension spec names files that don't exist here. The closest real equivalents:

| Spec path | Exists? | Actual equivalent |
| --- | --- | --- |
| `/tools/registry.ts` | No | `lib/site.ts` → `TOOLS: Tool[]` |
| `/clusters/registry.ts` | No | None. Tools carry a `group` field (`'Concrete' \| 'Landscape' \| 'Interior'`). There are no clusters and no hub pages. |
| `/lib/math/*` | No | `lib/concrete.ts` (slab), `lib/tools.ts` (everything else), `lib/format.ts` |
| `/components/Calculator.tsx` | No | Two calculators: `CalculatorSlab.tsx` (flagship and footing) and `CalculatorSimple.tsx` (generic, driven by config) |
| `/components/ToolPage.tsx` | No | `ToolLayout.tsx`, built by `makeToolPage.tsx` |
| `CHANGELOG.md` | No | None yet |

The spec also assumes a shipped "home-improvement cluster with its flagship" and "hubs". What actually shipped is 12 tools: Concrete 5, Landscape 4, Interior 3. Their flagship is `/concrete-slab-calculator`. There are 4 phase-2 stubs, set to noindex. Navigation is the footer tool list plus the home page grid, grouped by `group`. There are 0 hub pages.

The pasted spec is also **truncated**. Section 3 stops mid-sentence ("State-specific tools use a state"), and **sections 4–9 are missing**: the cluster definitions and tool lists, the phase plan (A–F and beyond), and the section 5 gate. I can't plan clusters 3–11 or run a gate without them.

## 1. What a tool config is today

There is no single `ToolConfig`. A tool is spread across four places:

```ts
// 1. Registry entry: lib/site.ts
interface Tool {
  slug: string;            // also the route and the OG filename
  name: string;
  blurb: string;           // one line, used on home tiles and related cards
  anchor: string;          // descriptive internal-link text
  related: string[];       // 3–4 sibling slugs
  status: 'full' | 'thin' | 'stub';   // stub = noindex, not in sitemap
  group: 'Concrete' | 'Landscape' | 'Interior';
}

// 2. Calculator config: components/simpleTools.ts (not used by slab/footing)
interface SimpleConfig {
  title: string;
  fields: FieldDef[];
  compute: (v: Record<string, number | string>) => SimpleOutput;
}
type FieldDef =
  | { kind: 'number'; id; label; unit?; unitSpoken?; prefix?; default: string;
      rule: 'positive' | 'nonneg' | 'int-positive' | 'int-nonneg'; hint? }
  | { kind: 'select'; id; label; default: string; options: { value; label }[]; hint? };
interface SimpleOutput {
  hero: { label; value; unit };
  stats: { label; value; sub? }[];
  summary: string;
}

// 3. Content: content/<slug>.mdx
export const meta = { title, description, h1, subhead };
export const faqs = [{ q, a }];            // feeds the visible FAQ and the FAQPage JSON-LD
export const sources = [{ label, href? }]; // optional
// MDX body below the exports

// 4. Route: app/<slug>/page.tsx (6 lines)
makeToolPage(slug, contentModule, <CalculatorSimple toolId={slug} />)
```

So adding a tool today touches **five** files:
- the registry entry
- the `simpleTools` config
- the MDX file
- the route file
- a function in `lib/tools.ts` plus its test

After that, run `npm run og`. The spec's rule of "one config + one MDX" doesn't hold yet (see §5, D1).

Validation for simple tools lives in the component (`checkRule` in `CalculatorSimple.tsx`), not in `/lib`. Only the slab math validates inside `/lib` (`calculateSlab` returns `{ ok, errors }`).

## 2. MDX section order today

There are two templates. Only the flagship meets the new spec's "8 FAQs, 800+ words".

**Flagship** (`concrete-slab-calculator.mdx`): 1,187 body words and 8 FAQs, 1,739 words in total.

1. `meta`, `faqs` (8), `sources`
2. How to use this (3 numbered steps)
3. The formula behind it (numbered steps + a worked example)
4. How much concrete does a yard cover? (reference table)
5. `<AdSlot variant="in-content" />`
6. Bagged vs ready-mix: which one
7. Waste factor: why 5% and when to use 10–15%
8. Slab thickness by use (table)
9. Rebar and sub-base
10. Cost in your area (price-range table, dated)
11. Common mistakes (6 bullets)

`ToolLayout` then appends the leaderboard ad, FAQ, related tools, and sources with the reviewed-by line.

**Thin pages** (the other 11): exports with 3 FAQs, then "How it works", one optional reference section, then "Tips". None comes close to 800:

| Page | Body words | FAQs | Total words |
| --- | ---: | ---: | ---: |
| concrete-footing-calculator | 215 | 3 | 413 |
| gravel-calculator | 193 | 3 | 387 |
| concrete-steps-calculator | 186 | 3 | 386 |
| concrete-bag-calculator | 175 | 3 | 385 |
| fence-post-concrete-calculator | 162 | 3 | 366 |
| paver-calculator | 162 | 3 | 355 |
| paint-calculator | 158 | 3 | 349 |
| tile-calculator | 163 | 3 | 349 |
| mulch-calculator | 157 | 3 | 348 |
| drywall-calculator | 137 | 3 | 339 |
| sod-calculator | 145 | 3 | 332 |

Non-tool pages: privacy 432, about 264, terms 258, disclaimer 217, contact 87.

## 3. Math primitives in /lib

`lib/concrete.ts`:
- **Rounding:** `ceilSafe(n)` and `ceilTo(n, step)`, both guarded against float noise.
- **Conversion:** `toFeet(ft, in=0)`, `cuFtToCuYd(cuFt)`.
- **Area:** `rectangleArea(L, W)`, `circleArea(D)`, `footingArea(Lft, Win)`.
- **Volume:** `volumeCuFt(area, thicknessIn)`, `applyWaste(cuFt, pct)`.
- **Concrete-specific:** `bagsNeeded(cuFt, 80|60|50)`, `bagsPerYard(size)`, `weightLb(cuFt)`, `rebarRectangleFt(L, W, spacing)`, `rebarCircleFt(D, spacing)`, `rebarFootingFt(L, bars)`, `rebarSticks(ft)`, `subBaseCuYd(area)`, `pickRoute(yd)`.
- **Full calculation:** `calculateSlab(SlabInput): { ok: true, result } | { ok: false, errors }`.
- **Parsing:** `parseNumber(raw, emptyAs=NaN)`.

`lib/tools.ts` holds per-tool composites, not primitives:
- `bagsForVolume(cuFt)`, `concreteBags(L, W, T, waste)`
- `concreteSteps({…})`, `fencePostConcrete({…})`
- `gravel({…})`, `mulch({…})`, `sod({…})`, `pavers({…})`
- `paint({…})`, `tile({…})`, `drywall({…})`, `cubicYards(L, W, D)`

`lib/format.ts`: `fmt(n, d)`, `fmtUpTo(n, max)`, `fmtMoney(n)`, `fmtYd(n)`, `fmtFeetInches(ft)`. These are en-US and USD only. There's no percent formatter.

Tests: 37 slab, 14 tools, 40 content. **Normal / boundary / invalid per compute is met only for the slab.** The `lib/tools.ts` tests have normal cases and some boundary cases, but no invalid cases, because invalid input is rejected in the component.

## 4. Missing from /lib for the clusters below

Only partly answerable, because sections 4–9 are missing (§0).

**Cluster 8 (roofing, deck, drywall, sod-cost, fence-cost):**
- `pitchFactor(rise, run = 12)`: √(1 + (rise/run)²). Needed for roof area from footprint. Missing.
- `squares(sqFt)` and bundles per square: roofing units. Missing.
- `countAlongRun(lengthFt, spacingIn, { ends })`: posts, joists, pickets, studs. The logic exists only inline in `rebarRectangleFt`. Missing as a primitive.
- `unitsForArea(area, unitCoverage, wastePct)`: the pattern behind tile, sod, drywall and pavers, but each repeats it inline. Missing as a primitive.
- `costRange(qty, low, high)`: a low/high estimate. Missing. There's no cost-range type at all today.

**Clusters 3, 4, 5, 7, 10, 11** (tax rates, contribution limits, income thresholds, state rules):
- **Progressive brackets:** `bracketTax(income, brackets)`. Missing.
- **Basic money math:** `pct()`, compound growth, amortization or PMT, net present value. All missing.
- **A dated data layer.** The spec requires a year, a source URL and a reviewed-by date on every figure. Nothing like this exists. Proposed: `lib/data/<topic>/<year>.ts` exporting `{ value, year, sourceUrl, reviewedOn }`, with a test that fails if a figure lacks any field or if one tool mixes years.
- **A state selector field type and state data tables.** Missing.
- **Percent and money input:** `FieldDef` has no percent kind and no currency-only kind. `prefix: '$'` exists.

### 4b. What each cluster needs, from the cluster table (received mid-audit)

Risk = data-accuracy exposure, not difficulty.

| # | Cluster | Missing /lib primitives | Dated data needed (year + source URL + reviewed-by date) | Risk |
| --- | --- | --- | --- | --- |
| 1 | Concrete, paint, tile, gravel, mulch, fence materials (exists) | `unitsForArea`, `countAlongRun` (de-duplicate the inline copies) | Price ranges only (already dated) | Low |
| 2 | Solar savings and payback by state | `solarKwhPerYear(kw, sunHours, derate)`, `paybackYears(net, savings, escalationPct)`, `npv()` | Retail $/kWh by state (EIA), peak sun hours by state (NREL), federal credit status. **2025 legislation changed the residential solar credit, so verify the 2026 status before shipping.** | High |
| 3 | Severance, child support, alimony by state | Per-state guideline engines: income shares, percentage of income, Melson. The support schedules are large tables. | Each state's guideline, schedule, year and statute URL. Most states have no severance statute (only WARN Act notice). Few states have an alimony formula. | **Very high** (legal, YMYL) |
| 4 | Debt snowball/avalanche, card payoff, student loan IDR | `amortize(principal, aprPct, payment)` → schedule, `payoffPlan(debts, 'snowball' \| 'avalanche', extra)` | IDR: plan rules and HHS poverty guidelines by year. **Federal IDR plans changed in 2025, so verify which plans exist in 2026.** | Medium. IDR is high. |
| 5 | Payroll tax, 1099 vs W-2, hourly ↔ salary with state overtime | `bracketTax(income, brackets)`, `fica(wages, year)`, `seTax(net, year)` | SS wage base, Medicare rates, federal brackets, the standard deduction, Pub 15-T, state income tax, state overtime rules (e.g. CA daily OT). All per year, all 50 states + DC. | High (data volume) |
| 6 | Rental: cash-on-cash, cap rate, BRRRR, house-hack | `pmt(ratePct, years, principal)`, `capRate`, `cashOnCash`, `refiCashOut` | None. All inputs come from the user. | **Low** |
| 7 | HSA vs FSA, HDHP break-even, deductible vs premium | `planAnnualCost(premium, deductible, coinsurance, oopMax, spend)`, `taxSavings(contrib, marginalPct)` | HSA/FSA contribution limits, HDHP minimum deductible and out-of-pocket maximum for the year (IRS Rev. Proc.) | Medium |
| 9 | Freight rate per mile, fuel surcharge, owner-operator cost per mile | `costPerMile(fixed, variable, miles)`, `fuelSurcharge(price, base, mpg)` | Diesel price changes weekly (EIA). Use a dated default the user can edit. | **Low** |
| 10 | Crypto cost basis and staking tax | Lot matching (FIFO, HIFO, specific ID), `bracketTax` | Capital-gains brackets by year. Staking is ordinary income (Rev. Rul. 2023-14). Per-wallet basis tracking applies from 2025. | High |
| 11 | Umbrella policy, term life amount | `dimeCoverage(debt, income, years, mortgage, education)`, `incomeReplacement(income, years, inflationPct)` | Inflation assumption only (dated) | Medium |
| 12 | Invoice generator with late fees and net-30 | Due-date and late-fee math | **State late-fee and usury caps vary.** This is a document generator, not a calculator. It needs a line-item editor and a print/PDF layout (new components, see §5). | Medium |

Cluster 8 isn't a new cluster. It extends #1 (spec §2); see D4 and D5.

**Count mismatch:** the spec's done condition says "9 phases, 9 hubs". The table has 12 clusters. With cluster 8 folded into cluster 1, that leaves **11 hub candidates**, so 2 must be dropped or merged. I need the phase plan to know which.

## 5. Deviations I intend to make, and why

**D1. Collapse the five touch points into "one config + one MDX".** Only with a go.
- Move to `tools/registry.ts`, where each entry holds the registry fields, `fields`, `compute`, `cluster`, and a static MDX import map.
- Add `clusters/registry.ts`, and replace the 15 route files with one `app/[tool]/page.tsx` using `generateStaticParams`.
- The slab and footing tools keep `CalculatorSlab`, registered with `calculator: 'slab'`.

Why: the spec's extension rule needs it, and the current layout makes duplicate or orphan slugs easy to miss. Risk: medium. Every URL, canonical and the sitemap must come out byte-identical. A test will diff the route list before and after.

**D2. Move validation into /lib.** Each `compute` gets `rules` checked by a tested `validate()`. The component calls it instead of `checkRule`. This makes "invalid" tests possible per compute.

**D3. Treat today's 12 tools as the `home-improvement` cluster and give it a hub at `/home-improvement`.** That keeps "never before home-improvement" meaningful. The current `group` becomes a sub-grouping inside the hub.

**D4. Breadth cap: home-improvement is at 100% (12 of 12).** Per spec §12, the next phase must be a different cluster. **Cluster 8 can't go next.** It also can't land until home-improvement is under 40%, which needs about 18 non-home-improvement tools first.

**D5. Near-duplicates in cluster 8:**
- `drywall` → `drywall-calculator` exists. Upgrade that page; no new slug.
- `sod-cost` → `sod-calculator` exists. Either add cost to it or ship `sod-cost-calculator` as a separate intent. That's your call.
- `fence-cost` → `fence-post-concrete-calculator` exists, but it's concrete only. A `fence-cost-calculator` for materials plus cost is a distinct intent. OK as a new slug.

**D6. "Same section order" means the flagship's order, generalized.** New tools use: How to use this → The formula behind it → Reference table → (ad) → Option A vs B → Adjustment factor → By-use table → Requirements → Cost (dated) → Common mistakes (6) → FAQ (8). That's the only existing template that reaches 800+ words and 8 FAQs.

**D7. The 11 thin pages fail "no page under 800 words".** They need to be expanded to the flagship template, about 3,500 new words across 11 pages, as part of whichever phase counts as home-improvement. This competes with the breadth cap (D4).

**D8. Legal and info pages (about, contact, privacy, terms, disclaimer) are under 800 words.** I read "no page under 800 words" as tool and hub pages only. Padding legal pages would break the "never pad" rule.

## 6. Blockers needing your input

1. **Paste the rest of the spec.** The cluster table arrived, but I still need: the end of section 3 (from "State-specific tools use a state…"), the section 5 gate, the phase plan (which cluster goes in which phase, and which 9 of the 11 hub candidates), and the tool list per cluster.
   - **Suggested next phase: cluster 6 (rental).** It's pure formulas with no dated government data, which makes it the lowest-risk way to prove the D1 refactor. It also starts paying down the breadth cap (D4).
   - **Runner-up: cluster 9 (freight).**
   - **Last, after a real reviewer is named: cluster 3 (child support, alimony).**
1b. **Cluster 12 (invoice generator)** needs new components: a line-item editor and a print layout. It doesn't fit the calculator config. Keep it, or drop it as one of the 2 excess clusters?
2. **D1 refactor:** go or no-go. Without it, "new tool = one config + one MDX" can't be true.
3. **Sod-cost:** fold into `sod-calculator`, or a new slug (D5).
4. **Reviewer:** finance and tax clusters are YMYL. The site still has a placeholder reviewer ("SlabMath Editorial"). I won't invent a credentialed person. A real name is needed before those pages go live.
5. **Brand:** "SlabMath" is a concrete-specific name being stretched to tax and finance. Keep it, or rename now, before more URLs and OG images bake it in?
