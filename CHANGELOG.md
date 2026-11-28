# Changelog

## 2026-11-28 — Solar sun-hours for 49 states and DC

- **NREL PVWatts v8 figures are now loaded for 49 states and DC** (19 before), one major city each, all on the NSRDB PSM V3 `tmy-2020` file. Only Alaska still asks for sun hours, because that file doesn't cover it (DECISIONS #42).
- **Accuracy copy matches the data.** The flat 23% loss is within 5% of PVWatts for 47 of 50 cities. The solar hub and panel calculator now name the three that run 5–7% high: Birmingham, Little Rock and Charleston WV.

## 2026-11-28 — Lighter pages, permanent HTTPS redirect

- **Initial JS max: 108.6 KB down to 98.9 KB gz.** The build gate is back to 100 KB (DECISIONS #2).
  - The legal and pay/tax math and data are split per tool.
  - The shared number helpers moved to `lib/num.ts`.
  - The analytics env vars are always defined, so no `process` polyfill ships.
- **Redirects:** `http://` now 301s to `https://`. This is Coolify's "permanent redirect" setting on the app (`is_permanent_redirect_enabled`), which is scoped to ToolCrate's routers only.

## 2026-11-28 — ToolCrate: 9 clusters, 52 tools

The site is rebranded from SlabMath to **ToolCrate** (https://toolcrate.cloud). It grows from 12 concrete and hardscape tools to 52 tools in 9 hubs.

### Shipped

| Hub | Tools |
| --- | --- |
| Home & Hardscape (`/home-improvement`) | concrete-slab, concrete-footing, concrete-steps, concrete-bag, fence-post-concrete, concrete-cost-per-yard, rebar, sonotube, gravel, paver, mulch, sod, sod-cost, fence-cost, cubic-yard, roofing, deck, paint, tile, drywall (20) |
| Solar (`/solar`) | solar-panel, solar-savings (state), solar-payback (3) |
| Severance & Family Law (`/legal`) | severance-pay, child-support (TX, NY, NV, MS, WI), alimony (IL, CO formulas; TX, MA, FL caps) (3) |
| Debt Payoff (`/debt`) | debt-snowball, debt-avalanche, credit-card-payoff, student-loan-repayment (4) |
| Pay & Taxes (`/taxes-and-pay`) | paycheck-tax (23 states built in), 1099-vs-w2, hourly-to-salary, overtime (FLSA + CA, AK, CO, NV), crypto-tax, crypto-staking-tax (6) |
| Rental Property (`/real-estate`) | rental-property, cap-rate, cash-on-cash-return, brrrr, house-hacking (5) |
| Insurance (`/insurance`) | hsa-vs-fsa, hdhp, hsa-contribution, term-life-insurance, umbrella-insurance (5) |
| Trucking (`/trucking`) | trucking-cost-per-mile, fuel-surcharge, freight-rate (3) |
| Invoicing (`/invoicing`) | invoice-generator (custom component), late-fee, net-30 (3) |

Content on every tool page:
- 800–1,200 words of body copy in the same 10-section order.
- Exactly 8 FAQs, each 40–70 words.
- A dated, sourced figure block on data-driven pages (`dataYear: 2026`).

Each hub has 800–1,400 words of guide copy.

The 11 original thin home-improvement pages were rewritten to the full standard. The 4 phase-2 stubs (concrete-cost-per-yard, cubic-yard, rebar, sonotube) are now full tools.

### Infrastructure
- **Cluster and tool registries.** `clusters/registry.ts` holds the clusters and `tools/<cluster>/registry*.ts` the tools. Routes come from the registry (`npm run gen:routes`, which runs on every build).
- **Per-tool calculator configs.** These live in `tools/<cluster>/configs/<slug>.ts`. A generated per-page wrapper means each page ships only its own tool.
- **Generic calculator.** It now supports repeating rows (debts, crypto lots, invoice lines), money and percent inputs, cross-field errors, notes and collapsible schedule tables. Validation moved to `lib/validate.ts`, which has tests.
- **Sourced figures.** Every government figure uses the `Sourced<T>` wrapper in `lib/data/`: year, primary https source and review date. A test fails on a missing field or on mixed years in one module.
- **New pages and navigation:**
  - Hub pages with CollectionPage and ItemList JSON-LD.
  - A header menu that works without JavaScript.
  - A home page with cluster tiles.
  - A sitemap that includes the hubs.
- **Content and registry tests** enforce word counts, the FAQ count, title and description length, banned phrases, `dataYear` and sources, related-link validity, and that each default input computes cleanly.
- **`npm run gate`** checks the definition of done against the built site:
  - 9 hubs and at least 45 tools
  - home-improvement at 40% or less
  - no page under 800 words
  - a complete sitemap
  - zero orphans, found by crawling links from `/`
- **Deploy.**
  - A Dockerfile builds on nginx.
  - `www` redirects to the apex domain with a 301.
  - Trailing slashes and `.html` get 301s, and unknown paths get a real 404.
  - The site deploys through Coolify from the public repo.

### Test totals
- Unit and content tests: 576 passing across 16 files.
- Gate: 8/8 pass.

## 2026-11-27 — SlabMath v0.1

The flagship concrete slab calculator shipped, plus 11 thin home-improvement tools, legal pages and a static export.
