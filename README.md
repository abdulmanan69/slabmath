# SlabMath

Free concrete and hardscape material calculators. Next.js 14 App Router, TypeScript, Tailwind, static export. No server, no database. All math runs in the browser.

Judgment calls and spec deviations are in [DECISIONS.md](./DECISIONS.md). Read it before launch.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Dev server at http://localhost:3000 |
| `npm test` | Unit tests (math) and content rules (word counts, titles, FAQs) |
| `npm run build` | Tests, then `next build` to `/out`, then inline CSS and check the performance budget. Fails on any of the three. |
| `npm start` | Serve `/out` locally |
| `npm run og` | Regenerate Open Graph PNGs in `public/og/`. Run it after adding a tool, then commit the images. |
| `npm run typecheck` | TypeScript check |

## Deploy

**Vercel:** import the repo. `vercel.json` sets the build command, the `out` output directory, clean URLs, no trailing slash and cache headers. No environment variables are required.

**Cloudflare Pages:**
- Build command: `npm run build`
- Output directory: `out`
- Environment variable `NODE_VERSION`: `20`

Headers come from `public/_headers`.

**Optional analytics:** set `NEXT_PUBLIC_CF_BEACON_TOKEN` or `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` at build time.

## Layout

```
app/                    Routes. Each tool route is ~6 lines that wire content + calculator.
components/
  CalculatorSlab.tsx    Flagship calculator (slab, circle, footing)
  CalculatorSimple.tsx  Generic calculator driven by simpleTools.ts
  ResultsPanel.tsx      Flagship results, copy/print/reset
  ToolLayout.tsx        Breadcrumbs, H1, calculator, copy, ads, FAQ, related, sources, JSON-LD
  AdSlot.tsx            Fixed-size ad placeholders (no ad code yet)
content/*.mdx           All page copy, FAQs (feed FAQPage schema), meta titles/descriptions
lib/
  concrete.ts           Slab math (pure, tested)
  tools.ts              Math for the other calculators (pure, tested)
  site.ts               Site config + tool registry (nav, sitemap, related links)
  seo.ts                Metadata + JSON-LD builders
scripts/
  postbuild.mjs         Inline CSS, measure pages, enforce budget
  og.ts                 OG image generator
```

## Editing copy

Each page's words live in `content/<slug>.mdx`:
- `meta` holds the title tag, meta description, H1 and subhead.
- `faqs` holds the visible FAQ and its schema.
- `sources` holds the citations.
- The body is the markdown below the exports.

`npm test` checks the spec rules: title under 60 characters, description length, 40–70 words per FAQ answer, 800–1,200 words of flagship body, and no banned phrases.

## Adding a calculator

1. Add a pure function to `lib/tools.ts` and a test to `lib/tools.test.ts`.
2. Add a config to `components/simpleTools.ts`.
3. Add an entry to `TOOLS` in `lib/site.ts`.
4. Write `content/<slug>.mdx`.
5. Copy any `app/<tool>/page.tsx` and change the slug.
6. Run `npm run og`.

## Before launch

- [ ] Replace `SITE.reviewer` in `lib/site.ts` with a real, named reviewer (DECISIONS #16).
- [ ] Create `hello@slabmath.com` and forward it to a monitored inbox (#26).
- [ ] Re-check the prices in the flagship cost table (#20).
- [ ] Expand the 11 secondary tool pages toward the flagship standard (#21).
- [ ] Have the privacy policy, terms and disclaimer reviewed (#27).
- [ ] After AdSense approval: add the ad units to `AdSlot.tsx`, add `public/ads.txt`, and enable Google's consent message (#24, #25).
- [ ] Run PageSpeed Insights on the live URL (#6).
