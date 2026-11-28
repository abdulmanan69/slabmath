# DECISIONS

Judgment calls made while building ToolCrate (first released as SlabMath), with the reason for each. Numbered so code comments can point here.

---

## Spec conflicts (read these first)

### 1. The "10x10x4 slab = 1.48 yd" test case is wrong

10 ft × 10 ft × 4 in = 100 sq ft × 0.333 ft = 33.33 cu ft. 33.33 ÷ 27 = **1.23 cu yd**.
1.48 cu yd is a **10 × 12 ft** slab at 4 in (40 cu ft ÷ 27).

The calculator does the correct math. `lib/concrete.test.ts` asserts both facts: 10×10×4 = 1.23 yd (orders 1.25, or 1.50 with the 5% default waste) and 10×12×4 = 1.48 yd. The other spec tests were implemented as written and pass: 1 cu ft of 80 lb bags = 2, zero/negative rejection, 15% waste, circle area.

### 2. The 60 KB initial-JS budget can't be met on Next.js 14 App Router

Next 14's App Router runtime (React DOM + router) is **87.4 KB gzipped before any app code**. That's the "First Load JS shared by all" line in every `next build`. No config removes it. Measured per page (postbuild report, gzipped):

| Route | HTML (incl. inlined CSS) | Initial JS | Font | Total |
| --- | ---: | ---: | ---: | ---: |
| /concrete-slab-calculator | 22.6 KB | 95.7 KB | 34.1 KB | 152.4 KB |
| Thin tool pages (e.g. /gravel-calculator) | ~13 KB | 96.4 KB | 34.1 KB | ~143.5 KB |
| Content pages (/, /about, /privacy, …) | ~10 KB | 85.3 KB | 34.1 KB | ~129.5 KB |

Every page is far under the 400 KB page-weight budget. Initial JS is ~36 KB over the 60 KB target.

What I did instead:
- `scripts/postbuild.mjs` measures every page after each build and **fails the build** if a page goes over 400 KB total or 100 KB initial JS. That's a regression gate set just above today's floor, so bloat can't creep in.
- The gate briefly went to 110 KB on 2026-11-28, when one shared legal module put every family-law table on each legal page (108.6 KB). The second 2026-11-28 pass brought it back to 100 KB:
  - Math and data are now split per tool. Severance, child support and alimony each import their own module, and so does each pay and tax tool. `lib/math/legal.ts` and `lib/math/taxes-and-pay.ts` are re-export barrels for tests only.
  - State link tables are split the same way: `legal-child-support-links-2026.ts` and `legal-alimony-statutes-2026.ts`.
  - `ceilSafe`, `ceilTo` and `parseNumber` moved to `lib/num.ts`. Importing them from `lib/concrete.ts` had put the slab math in the chunk every tool page shares. webpack keeps a module's exports if any page uses them.
  - `next.config.mjs` defines the analytics `NEXT_PUBLIC_*` vars as `''` when unset. An undefined one stays as `process.env.X`, and webpack then ships a `process` polyfill.
- Heaviest page after the second pass: child support at 98.9 KB. Alimony is 98.6 KB, pay and tax pages are 97 KB or less, and content pages are 85.3 KB.
- Rule for new tools: a config imports only the math module for its own tool. Never import a cluster barrel from client code.
- Kept the app's own JS small. The flagship calculator adds ~10 KB over the framework.

If 60 KB is a hard requirement, the options are:
- **Astro + Preact islands** (or plain HTML + a ~6 KB vanilla script): about 10–15 KB per page. This breaks the "Next.js 14" constraint.
- **Next.js Pages Router with `unstable_runtimeJS: false`** and a vanilla calculator script. It's unstable and also breaks the App Router constraint.
- **Post-build stripping of the Next runtime** from the exported HTML. It's fragile across Next upgrades and makes `next dev` behave differently from production. Not recommended.

### 3. Circle rebar uses a real clipped grid, not "circumference + 2 × diameter"

The spec formula ignores the spacing input, so 12 in and 24 in grids give the same answer. It also under-orders badly: a 10 ft circle at 12 in needs about 152 linear ft, and the spec formula gives 51. `rebarCircleFt()` lays the same square grid as the rectangle and clips each bar to the circle (sums the chord lengths both ways).

### 4. Footing rebar is continuous bars, not a grid

Spacing makes no sense in a trench. In footing mode the rebar control becomes "None / 1 / 2 / 3 continuous bars" (default 2), and the linear feet are bars × length.

### 5. Word count: body sections 4–12 are held to 800–1,200 words. The FAQ is counted separately.

The per-section targets in spec §7 add up to about 1,390 words. The 8 FAQ answers at 40–70 words add another 320–560. So "800–1,200 total" can't hold for both. Body sections 4–12 are **1,187 words** and FAQ answers are 56–62 words each. `content/content.test.ts` enforces both ranges, the title and description lengths, the 8-FAQ count, the subhead limit and the banned-phrase list. The build runs these tests.

### 6. LCP on "simulated 4G" depends on how you measure

| Lighthouse 12, mobile, localhost static build | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| /concrete-slab-calculator, simulated (default), 5 runs | 98–99 | 100 | 100 | 100 | 1.1 s | 2.1–2.2 s | 30–110 ms | 0 |
| /gravel-calculator, simulated | 99 | 100 | 100 | 100 | 0.8 s | 2.1 s | 50 ms | 0 |
| / (home), simulated | 100 | 100 | 100 | 100 | 0.7 s | 1.8 s | 40 ms | 0 |
| /concrete-slab-calculator, applied devtools throttling, 3 runs | 87–93 | n/a | n/a | n/a | 1.0–1.3 s | **1.0–1.3 s** | 320–500 ms | 0 |

- **Simulated LCP is 2.1–2.2 s.** On localhost, the first paint happens after the JS chunks have downloaded. Lighthouse's Lantern model then charges all ~96 KB of JS to LCP. With real applied 4G throttling, the page paints long before JS arrives and **LCP is 1.0–1.3 s**. Recheck with PageSpeed Insights on the deployed URL. It'll read from a real CDN.
- **TBT under applied throttling is 300–500 ms on every page, including the home page**, which has almost no client code. That's React/Next boot time at 4× CPU slowdown (see #2). The default simulated method reports 30–110 ms.
- Things I tried and kept: inlined CSS, `content-visibility: auto` on below-fold copy (cut style/layout time and made TBT stable), no font preload (see #17).
- Things I tried and rejected: `defer` instead of `async` on the Next chunks (no change), `font-display: optional` (no change).

### 7. `applicationCategory` is "UtilitiesApplication", not "UtilityApplication"

Google's SoftwareApplication docs list `UtilitiesApplication`. schema.org accepts any text, so the spec's value would validate but wouldn't match Google's list. I didn't add `aggregateRating`. A rating with no real reviews would be fabricated, so the WebApplication markup is valid but won't earn a star snippet.

### 8. FAQPage markup is valid but won't produce FAQ rich results

Since August 2023, Google shows FAQ rich results only for well-known government and health sites. The markup still helps parsers and AI answers. It was validated with validator.schema.org: WebApplication, BreadcrumbList and FAQPage, 0 errors, 0 warnings. (The FAQ answer text was shortened in the pasted copy; the structure was identical.)

---

## Calculator behavior

### 9. What rounds and how
- **Cubic yards to order:** rounded **up** to the next 0.25 yd. This is the 48 px hero number. The exact figure is shown under it.
- **Bags, rebar sticks:** rounded up to whole units. A 1e-9 epsilon keeps float noise (2.0000000000000004) from adding a bag.
- **Sub-base gravel:** rounded up to 0.25 yd. Gravel is ordered too, and the spec says "never round down anywhere a quantity is ordered".
- **Weight:** rounded up to the whole pound.
- **Costs:** rounded to the cent. Ready-mix cost uses the *ordered* yards, because that's what the plant bills. Bag cost uses the bag count. Both are labeled as excluding delivery and short-load fees.

### 10. Route recommendation between 1 and 2 cubic yards
The spec defines "< 1 yd: bags" and "> 2 yd: ready-mix" but not the middle. Between 1 and 2 yd the default is **ready-mix**, which matches the 1-yard crossover in the copy. The badge reads "Best here, check short-load fee" and the summary tells the user to ask about the fee. Both costs always show.

### 11. Summary sentence and "bags on hand for the corners"
On the ready-mix route, the summary suggests keeping **2 spare bags** for low corners and touch-ups (`SPARE_BAGS`). On the bag route there's no ready-mix order to round, so the sentence gives the bag count instead.

### 12. Defaults
10 × 10 ft rectangle, 4 in, 5% waste, **80 lb bag** (most common, 45 per yard), $165/yd, $6.50/bag, **rebar 18 in on center** (common residential grid). Prefilled values mean the page server-renders a real worked answer:
- The results panel is populated at first paint, so there's no layout shift and no spinner.
- If JavaScript fails, the visitor still sees a complete example plus a line telling them to use the formula. A `<noscript>` block gives the quick math.

### 13. "Sticky results on mobile"
Pinning the whole results panel would cover the inputs. Instead, after the first edit and while the results panel is still below the viewport, a **compact fixed bar** shows the order yards and bag count, with a "Details" jump link. It hides once the panel is on screen or scrolled past, and on desktop (≥1024 px). Fixed positioning means zero CLS. The bar is `aria-hidden` because it duplicates the live region.

### 14. Live regions
- The hero number + summary are one `aria-live="polite" aria-atomic="true"` region. The 6-card grid sits outside it, so screen readers don't hear six cards on every keystroke.
- Validation errors are announced through a separate polite status region.
- Errors show after a field is blurred or the form is submitted, never mid-typing.
- Submitting the form (button or Enter) moves focus to the results.

### 15. Inputs
- `type="text" inputmode="decimal"` instead of `type="number"`. This avoids spinners, scroll-wheel changes and `e` notation, and accepts "1,250".
- Inches fields may be blank (treated as 0). A dimension is rejected only if feet + inches ≤ 0 or either part is negative.
- Price fields accept 0 but not negatives.

---

## Content and SEO

### 16. Reviewer line
The spec asks for a named reviewer. I didn't invent a person or a credential. `lib/site-config.ts → SITE.reviewer` currently says "ToolCrate Editorial" (see #47). **Before applying to AdSense, replace it with a real person**, ideally a working concrete contractor, along with their role.

### 17. Fonts
- Archivo, a variable font on the wght axis, served through `next/font/google` (self-hosted at build), latin subset, `font-display: swap`. CSS uses only 400 and 700. Tabular figures were verified in the browser.
- `preload: false`: preloading put 34 KB on the LCP critical path in Lighthouse. The `@font-face` rule is inlined, so the font request still starts at first layout, and the size-adjusted Arial fallback keeps CLS at 0.
- Side note: Next 14 omits font preload tags on **Windows** builds. Its manifest plugin matches `/next-font-loader/` with forward slashes. That's moot with `preload: false`.

### 18. CSS is inlined
Next 14 App Router can't inline CSS (`experimental.inlineCss` arrived in Next 15). `scripts/postbuild.mjs` inlines the stylesheet (~18 KB raw, ~4.5 KB gzipped) into each HTML file. It also switches the original `<link>` to `media="print" onload="this.media='all'"`, so React finds it by `href` during hydration and doesn't inject a second, render-blocking copy. This was verified in the browser: one link, no duplicate.

### 19. Plain `<a>`, not `next/link`
`next/link` prefetches the RSC payload of every link in the viewport. With the footer and related-tool links, that's 15–20 extra requests per page on 4G. Pages are static HTML, so full navigations are fast.

### 20. Prices and sources
- Ready-mix at **$125–$185/yd**, the short-load fee at **$40–$60/yd or $100–$350 flat**, and the **80 lb bag at $5.50–$10** come from a November 2026 web search of published cost guides (HomeGuide, HomeAdvisor) and big-box retail listings. **Re-check these before launch and at least yearly.**
- Code references (IRC R506, R403, R311.7; ASTM C94; ACI 306) are cited by name, linking only to the ICC code site root, so no deep link goes stale. Confirm the edition your target markets have adopted.

### 21. Thin pages are indexed; phase-2 stubs are not
- The 11 secondary tools each have a working calculator, 230–330 words of real copy, 3 FAQs (each 40–70 words, with FAQPage schema), related links and full metadata. They're indexable and listed in the sitemap. Expand each toward the flagship standard before applying to AdSense.
- The phase-2 routes (`/concrete-cost-per-yard`, `/cubic-yard-calculator`, `/rebar-calculator`, `/sonotube-calculator`) are `noindex`, left out of `sitemap.xml`, and linked from nowhere. Each points to the existing tool that covers the same math.

### 22. Trailing slashes and redirects
- `trailingSlash: false` in Next. Canonicals have no trailing slash.
- On Vercel, `vercel.json` sets `trailingSlash: false` and `cleanUrls: true`, so `/x/` and `/x.html` redirect permanently to `/x`.
- Cloudflare Pages does the same by default.
- Both hosts use **308** (permanent). Google treats 308 like 301. If a literal 301 is required, add a `redirects` rule with `"statusCode": 301` in `vercel.json`, or a Cloudflare redirect rule.
- www → apex is a DNS/host setting. Set it when you attach the domain.

### 23. Open Graph images
- `npm run og` renders a 1200×630 PNG per page into `public/og/` (sharp, from an SVG template). The generated files are committed.
- Generation isn't part of `npm run build` because CI images may lack the fonts librsvg needs.
- Legal pages share `default.png`. **Re-run `npm run og` when you add a tool.**

---

## Ads, legal, privacy

### 24. Ad slots
- **In-content 300×250** after the "How much concrete does a yard cover?" section. It's `max-width: 100%` because a 320 px phone has a 288 px content column.
- **Leaderboard** before the FAQ: 728×90 from 768 px up, **320×100 below 768 px**. A 728 px unit can't fit a phone without horizontal scroll.
- **Sidebar 300×600**: desktop only, sticky.
- All three are fixed-height dashed placeholders labeled "Advertisement", so nothing shifts when real units arrive. To go live, put the AdSense `<ins>` inside each wrapper in `components/AdSlot.tsx`, add the AdSense script with `async`, and **add `public/ads.txt`** with your publisher ID. None of that ships today.

### 25. Consent
No cookie wall, per spec. When ads go live, turn on Google's own certified CMP (AdSense → Privacy & messaging) for EEA/UK/CH traffic and the US state-privacy message. AdSense requires a certified CMP for EEA/UK traffic, and Google's is free. The privacy policy already describes this.

### 26. Contact address
`hello@toolcrate.cloud` is set in `lib/site-config.ts`. Before launch, create it (Cloudflare Email Routing is free) and forward it to a monitored inbox. The contact page promises a reply within 2 business days.

### 27. Legal text
The privacy policy, terms and disclaimer are plain-English drafts covering:
- AdSense and its cookies
- the Google Ads Settings and aboutads.info opt-outs
- Google's partner-sites policy
- no warranty, and estimates only

The terms have no governing-law or arbitration clause, because that depends on where the operator is based. Have a lawyer review all three before launch.

---

## Design and accessibility

### 28. Colors
- The palette is as specified. Input borders use `#6B7280` instead of `#D1D5DB`: form controls need 3:1 against the page (WCAG 1.4.11), and `#D1D5DB` on white is 1.5:1. `#D1D5DB` remains for dividers.
- Dark mode uses CSS variables only. The accent becomes `#FB923C`, because `#C2410C` on `#111827` is 3.4:1 and fails text contrast. Text on accent buttons switches to ink.
- All text pairs are ≥ 4.5:1. Lighthouse accessibility scores 100.

### 29. Breakpoints
The page is single-column below 1024 px, with calculator + 300 px sidebar from 1024 px. Inside the form, fields go two-up from 768 px. There's also a custom `sm` at 480 px.

Overflow check: 20 pages (every phase-1 page, the legal pages, the 404 and one stub) × 320/375/768/1024/1440 px, rendered in same-origin iframes in Chrome. Zero horizontal overflow. The calculator form starts at 331 px from the top on a 320 px-wide screen, so it's above the fold.

### 30. Visible focus
A 3 px ink outline with 2 px offset on every `:focus-visible` element, including the visually hidden thickness radios (shown on their labels). The skip link appears on the first Tab.

---

## Engineering

### 31. Tests run inside the build
`npm run build` = `vitest run` → `next build` → `postbuild`, so a math regression, broken content rule or budget overrun fails the deploy. There are 91 tests: 37 for slab math, 14 for the other tools, 40 for content.

### 32. Analytics
Off by default. Set `NEXT_PUBLIC_CF_BEACON_TOKEN` (Cloudflare Web Analytics) or `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` at build time to emit a single deferred script tag.

### 33. Footing page
`/concrete-footing-calculator` reuses the flagship calculator with the Footing shape preselected, so footing math lives in one tested module.

### 34. Generic calculator for the other 10 tools
- `components/CalculatorSimple.tsx` renders inputs and results from a config in `components/simpleTools.ts`. Each config calls a pure function in `lib/tools.ts`, and those functions have unit tests.
- Each route passes its own calculator element, so the slab calculator isn't bundled into pages that don't use it. The budget gate caught that mistake once.

### 36. Number sizes in the results
The hero number is 48 px. The six secondary cards use 24 px tabular figures. At 40 px, "$682.50" won't fit a two-up card on a 320 px phone. The spec's "results numbers 40px+" is applied to the hero only.

### 35. Assumptions in the secondary tools (editable in the UI where it matters)
- Gravel: 1.4 tons per cubic yard and 10% compaction extra, both editable.
- Sod: 16 × 24 in slabs. Pallet size is editable, default 450 sq ft.
- Pavers: 1 in bedding sand, joints ignored (rounds high).
- Paint: a door is 21 sq ft and a window 15 sq ft.
- Drywall: openings not subtracted.
- Fence posts: 50 lb fast-setting bags at 0.375 cu ft, 80 lb standard bags at 0.60.

---

## ToolCrate expansion (2026-11-28)

### 37. Rebrand to ToolCrate, nine hubs instead of eleven
The user owns toolcrate.cloud, and a concrete brand can't carry tax and family-law tools. The cluster table had 12 rows, but the spec's done condition says 9 hubs. So:
- roofing and decks (cluster 8) fold into home-improvement, as the spec says;
- HSA/FSA (7) and life/umbrella (11) share an **Insurance** hub;
- payroll (5) and crypto tax (10) share **Pay & Taxes**.

Result: 9 hubs, 52 tools, and home-improvement at 20/52 = 38.5%, under the 40% cap.

### 38. One config file per tool, generated routes
A tool is a registry entry, a config at `tools/<cluster>/configs/<slug>.ts`, and an MDX file. Routes are generated, never hand-written. Per-tool configs plus a generated per-page wrapper keep each page's JS to its own tool. One shared config per cluster put every tool's math on every page and broke the JS gate. Parallel work streams could also add tools without touching the same file.

### 39. Sod cost is its own page
`sod-cost-calculator` prices the job, and `sod-calculator` stays a quantity tool, with links between the two. "How much sod" and "sod cost" are different searches, and one page would serve neither well.

### 40. Family-law tools output numbers only where the formula is verified
- **Child support:** numbers for TX, NY, NV, MS and WI, implemented from each state's statute or guideline.
- **Alimony:** a formula for IL and CO. TX, MA and FL get statutory caps only, labeled as ceilings, not awards.
- **Every other state:** "no estimate", plus the official state calculator or statute link. A wrong child-support number is worse than none.
- **New York alimony:** no number, because the 2026 payer cap couldn't be verified on nycourts.gov, which is blocked from the build machine.

### 41. State tax coverage
- **Paycheck tax** builds in 8 no-wage-tax states and 15 flat-rate states, each verified against 2026 state sources. Every other state uses a rate the user enters, with a link to the state agency directory. That includes Florida and Idaho, whose sites refused connections.
- **Overtime** implements FLSA plus the four daily-overtime states DOL lists: CA, AK, CO and NV.

### 42. Solar sun-hours, filled in batches
PVWatts values come from live API calls. The public key allows about 10 calls an hour, so they were loaded in batches on 2026-11-28: 19, then 30, then all 49 states and DC.
- Every row uses the same inputs and the same `tmy-2020` weather vintage.
- **Alaska is left out.** PSM V3 GOES doesn't cover it, and PVWatts falls back to PSM V4 Polar `tmy-2023`, another vintage. Alaska asks for sun hours and links to PVWatts.
- **The flat 23% loss stays.** Against PVWatts it runs −3.5% to +7.1%. No single flat loss gets all 50 cities within 5%: the implied derates span 0.719–0.798. 47 cities are within 5%. Birmingham, Little Rock and Charleston WV run 5–7% high, and the copy names them and says to use about 28% losses there. `solar.test.ts` pins that claim.

### 43. When a .gov site blocked the build machine
studentaid.gov, hud.gov, codes.iccsafe.org and several state legislatures refused automated fetches. In those cases, figures were verified against the statute or regulation itself (Cornell LII, uscode.house.gov, eCFR) or a Wayback capture of the official URL. Figures that couldn't be verified that way were left out or turned into labeled inputs. Each work stream's report lists them, and data-module `note` fields record the source used.

### 44. Prices are labeled inputs, not facts
Big-box retail sites block automated reads, so bag, lumber, shingle and panel prices are inputs whose defaults are labeled as examples. Market ranges in the copy cite dated cost guides that were opened (LawnStarter, Fixr, This Old House, Ergeon, Lawn Love, Berkeley Lab). The slab page's ready-mix range was corrected to $120–$150 a yard to match the cost-per-yard page and its sources.

### 45. Disclaimers widened
- Tool pages outside home-improvement end with "Estimates only, not financial, tax, legal or insurance advice."
- Legal pages carry an "estimate, not legal advice" sentence in the copy.
- The disclaimer and terms now cover financial decisions.

### 46. Site config split from the registry
`SITE` lives in `lib/site-config.ts`, so client components can import it without bundling all 60 tool definitions (5–10 KB per page).

### 47. Reviewer, still a placeholder
"ToolCrate Editorial" is not a person. Tax, insurance and family-law pages are YMYL. Before AdSense, name real reviewers per hub. At minimum: a CPA or EA for Pay & Taxes, and an attorney for Severance & Family Law.
