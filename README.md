# ToolCrate

Free calculators for home projects, money, pay and taxes, live at https://toolcrate.cloud. Built with Next.js 14 App Router, TypeScript and Tailwind, as a static export served by nginx. There's no server and no database, and all the math runs in the browser.

The site has 52 tools in 9 hubs. Read [DECISIONS.md](./DECISIONS.md) and [CHANGELOG.md](./CHANGELOG.md) before changing anything.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server at http://localhost:3000. Run `npm run gen:routes` first after registry changes. |
| `npm test` | All tests: math, validation, sourced data, registry wiring, content rules |
| `npm run build` | `gen:routes` → tests → `next build` → inline CSS plus page budget check. Fails on any error. |
| `npm run gate` | Definition-of-done checks on the built `/out`: hubs, tool count, breadth cap, 800+ words, sitemap, orphans |
| `npm run og` | Regenerates the 1200×630 OG images in `public/og/`. Run it after adding a tool or hub, then commit the PNGs. |
| `npm start` | Serve `/out` locally |

## Add a tool

1. **Registry entry.** Add a `ToolDef` in `tools/<cluster>/registry.ts`. Slugs must be unique site-wide.
2. **Config.** Create `tools/<cluster>/configs/<slug>.ts` with a default-exported `SimpleConfig`. The field and output types are in `tools/types.ts`.
3. **Math.** Put the math in `lib/math/<cluster>.ts`, with a normal, a boundary and an invalid test for every compute.
4. **Government figures.** These go in `lib/data/<topic>-<year>.ts`, wrapped in `sourced()`. Each needs a year, an https primary source and a review date.
5. **Content.** Create `content/<slug>.mdx`. Use the template in [docs/BUILD_BRIEF.md](./docs/BUILD_BRIEF.md): 800–1,200 words, 8 FAQs, and `dataYear` on data-driven tools.
6. **Finish.** Run `npm run build && npm run gate`, then `npm run og`.

Routes under `app/<slug>/` are generated, so never edit them by hand. A tool whose calculator doesn't fit the generic config uses `calc: { custom: 'Name' }` and the component at `tools/<cluster>/Name.tsx`.

## Layout

```
clusters/registry.ts       9 hubs, nav order
tools/<cluster>/           registry, per-tool configs, optional custom components
tools/types.ts             ToolDef, SimpleConfig, field types
lib/math/                  pure calculator math + tests
lib/data/                  sourced, dated figures (one year per module)
lib/validate.ts            field validation shared by all generic calculators
components/                ToolLayout, hub page, CalculatorSimple, CalculatorSlab, nav, ads
content/<slug>.mdx         tool copy, FAQs, sources
content/hubs/<cluster>.mdx hub guide copy
scripts/                   gen-routes, postbuild (CSS inline + budget), gate, og
deploy/nginx.conf          clean URLs, 301s, www → apex, cache headers
Dockerfile                 node build → nginx
```

## Deploy

The Hostinger VPS runs Coolify at `coolify.becxus.cloud`. The app "toolcrate" builds from `github.com/abdulmanan69/slabmath` (branch `main`) with the Dockerfile. To ship:
1. Push to `main`.
2. Trigger a deploy in Coolify, or `POST /api/v1/deploy {"uuid":"<app uuid>"}`.

DNS: `toolcrate.cloud` and `www` both have A records pointing to 2.25.105.88. Let's Encrypt is handled by Coolify.

## Before AdSense

- [ ] Name real reviewers per hub (DECISIONS #47).
- [x] Create `hello@toolcrate.cloud` and forward it to a monitored inbox (ImprovMX forwarding).
- [ ] Have the privacy policy, terms and disclaimer reviewed by a lawyer.
- [x] Fill in solar sun-hours: 49 states and DC loaded. Alaska asks for sun hours (#42).
- [ ] After approval: add ad units to `components/AdSlot.tsx`, add `public/ads.txt`, and turn on Google's consent message.
