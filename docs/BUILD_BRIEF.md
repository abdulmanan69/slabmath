# Build brief for cluster work streams

You are adding calculators to **ToolCrate** (https://toolcrate.cloud): a Next.js 14 App Router static export, TypeScript and Tailwind. All math runs client-side. Several work streams run **in parallel in this same folder**, so touch only the files your stream owns.

## What a tool is

A tool is made of these pieces, and nothing else:

1. **Registry entry.** A `ToolDef` in your cluster's registry file (types in `tools/types.ts`):
   - `slug`, `name`, `blurb` (one line), `anchor` (descriptive link text), `cluster`, `group` (one of the cluster's groups in `clusters/registry.ts`, if it has any).
   - `related`: 3–4 live slugs, same cluster preferred, only slugs that exist when you finish.
   - `status: 'full'`.
   - `calc` (omit for the generic calculator).
2. **Calculator config.** A default export `SimpleConfig` in `tools/<cluster>/configs/<slug>.ts`. Field kinds:
   - `number`: rule `positive` | `nonneg` | `int-positive` | `int-nonneg` | `any`, optional `min`/`max`, `prefix: '$'`, `unit: '%'`.
   - `select`: use this for a state selector.
   - `text`
   - `rows`: a repeatable group, e.g. a list of debts, crypto lots or invoice lines.

   `compute(values)` returns `{ hero, stats, summary, table?, notes? }`, or `{ error, field? }` for cross-field problems (for example "the payment doesn't cover the interest"). `table` is shown collapsed; keep it to 60 rows or fewer (aggregate by year if longer). Format with `lib/format.ts`: `fmt`, `fmtMoney`, `fmtMoney0`, `fmtPct`, `fmtMonths`, `fmtUpTo`.
   - Custom UI only if the generic calculator truly can't do it. Put it in `tools/<cluster>/<Name>.tsx` with `'use client'`, default export with props `{ slug }`, and registry `calc: { custom: '<Name>' }`.
3. **Math.** Pure functions in `lib/math/<cluster>.ts` with tests in `lib/math/<cluster>.test.ts`.
   - Every compute needs at least **one normal, one boundary and one invalid test**. Use `runConfig(config, overrides)` from `lib/validate.ts` for the invalid cases (it returns field errors).
   - Reuse `ceilSafe`, `ceilTo` and `parseNumber` from `lib/concrete.ts`.
   - Anything a person buys or orders rounds **up**.
4. **Government figures.** Tax rates, limits, thresholds, state rules and published averages go in `lib/data/<topic>-<year>.ts`, each wrapped in `sourced({ value, year, source, sourceUrl, reviewedOn: '2026-11-28' })` from `lib/data/sourced.ts`.
   - One module = one year. The test fails on mixed years.
   - `sourceUrl` is the **primary** source, https: irs.gov, ssa.gov, dol.gov, eia.gov, nrel.gov, studentaid.gov, hhs.gov, a state `.gov`, a statute.
5. **Copy.** `content/<slug>.mdx`. The template is below.
6. **Hub copy.** `content/hubs/<cluster>.mdx`, one per cluster, owned by the stream named in your assignment.

Don't create or edit routes under `app/`. Don't run `gen:routes`, `next build` or `npm run build`. The integrator runs those.

## MDX template (tests enforce the numbers)

```mdx
export const meta = {
  title: '…',          // < 60 chars, primary keyword first
  description: '…',    // 140–160 chars, says "free", names what it returns
  h1: '…',
  subhead: '…',        // ≤ 25 words: what it returns, and that it runs locally
  dataYear: 2026,      // REQUIRED on solar, legal, debt, taxes-and-pay, insurance tools
};
export const faqs = [ { q: '…', a: '…' }, /* exactly 8 */ ];
export const sources = [ { label: '…', href: 'https://…' } ];  // ≥1 https primary source on data clusters
```

FAQ rules:
- Real questions people search (People Also Ask style).
- Each answer is **40–70 words**.
- Answers state the year when they use a figure.

Body: **800–1,200 words**, counted without exports and tables' rule lines. Use these sections **in this order**. Adapt the heading wording to your topic, but keep each section's purpose:

1. **How to use this**: 3 numbered steps, ~70–80 words.
2. **The formula behind it**: plain-English numbered steps plus a worked example that matches the calculator's default inputs. ~130–150 words.
3. **Reference table section**: a GFM table plus ~150–200 words.
4. `<AdSlot variant="in-content" />`, on its own line.
5. **A vs B: which one**: the real decision the searcher faces, honest downsides of each. ~200–250 words.
6. **Assumptions / adjustment factor**: what the default assumes and when to change it. ~150–180 words.
7. **By-situation table**: a table plus ~100–120 words.
8. **Rules and requirements**: law, plan or code rules, with the year. ~150–180 words.
9. **Cost / limits / numbers to know**: dated figures. ~130–150 words.
10. **Common mistakes**: exactly 6 bullets.

`ToolLayout` adds the FAQ, related tools and the sources and reviewed-by block. Don't add them in MDX. Hub MDX is 800–1,400 words, written as a guide to choosing between the cluster's tools. It may have FAQs (40–70 words each), and has no AdSlot.

## Voice (non-negotiable)

- US English, second person, short sentences. Blunt and practical, like a good professional at the counter.
- Imperial units, US dollars.
- Never pad. Never hedge. If a number depends on a condition, state the condition in one clause and move on.
- Banned (the test fails on them): elevate, seamless, unlock, "in today's", "fast-paced world", "whether you're a", "click here", delve, game changer.
- Keep em dashes rare.

## Data accuracy (non-negotiable)

- The current date is **2026-11-28**. Use **tax year 2026** figures for every tax, limit and threshold. Never mix years in one tool.
- **Verify every figure** you state against the primary source using your web tools (search, then fetch the .gov page).
  - **Don't invent statistics. Don't cite a source you didn't open.**
  - If you can't verify a figure, leave it out, or make it a user input with a clearly labeled default. Then list it in your report.
- Rules changed in 2025 for some topics. Don't rely on memory for: the residential solar credit, student-loan repayment plans, HSA/HDHP rules, tax brackets and deduction amounts, the Social Security wage base.
- Legal and medical tools need a plain disclaimer sentence in the copy ("estimate, not legal advice").

## Calculator rules

- **No `Date.now()` or `new Date()` in defaults or compute.** It breaks hydration on a static site. Dates are `text` fields in `YYYY-MM-DD` with a fixed default; parse them in compute.
- No network calls.
- Defaults must produce a valid result. The registry test runs every config with its defaults.
- State selectors are one select field on one page. **Don't create per-state pages.** If you can only source some states:
  - support those states;
  - for the rest, show a notes line with the official state calculator link and fall back to a user-entered rate.

## Files you may touch

Only:
- your cluster's registry file(s)
- `tools/<cluster>/configs/*.ts`
- optional `tools/<cluster>/*.tsx` custom components
- `lib/math/<cluster>.ts` and its test
- `lib/data/<your-topic>-*.ts`
- `content/<your slugs>.mdx`
- your hub MDX (if assigned)

Don't edit shared files: `components/*`, `lib/site.ts`, `lib/validate.ts`, `lib/format.ts`, `tools/types.ts`, `tools/registry.ts`, `clusters/registry.ts`, the test harnesses, or other clusters' files. If you need a shared change, put it in your report.

## Checks before you finish (run them; all must pass for your files)

```bash
npx vitest run lib/math/<cluster>.test.ts lib/data tools/registry.test.ts
npx vitest run content/content.test.ts -t "<slug>"      # for each of your slugs, and the hub slug
npx tsc --noEmit                                        # ignore errors in files you don't own (other streams are mid-edit)
```

## Report (your final message)

- Slugs shipped.
- Body word count and FAQ count per slug.
- Test results.
- Every figure with its year and source URL.
- Any figure you couldn't verify, and what you did instead.
- Any shared change you need.
