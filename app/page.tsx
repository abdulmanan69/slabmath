import { JsonLd } from '@/components/JsonLd';
import { PHASE1_TOOLS, SITE } from '@/lib/site';
import { buildMetadata, websiteLd } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'SlabMath: Free Concrete, Gravel & Paver Calculators',
  description:
    'Free calculators for concrete slabs, footings, steps, bags, gravel, mulch, sod, pavers, fence posts, paint, tile and drywall. Real numbers, no sign-up.',
  path: '/',
  og: 'home',
});

const groups = ['Concrete', 'Landscape', 'Interior'] as const;

export default function Home() {
  return (
    <>
      <JsonLd data={websiteLd()} />
      <div className="mx-auto max-w-page px-4 pb-8 pt-6">
        <h1 className="text-[1.75rem] sm:text-4xl md:text-5xl">Material calculators that give you a number you can order</h1>
        <p className="mt-3 max-w-prose text-lg text-muted">
          Enter your sizes, get cubic yards, bags, tons or sheets. Every quantity rounds up, so you never come up short on
          pour day. The math runs in your browser.
        </p>

        <section id="tools" aria-labelledby="tools-h" className="mt-8 scroll-mt-4">
          <h2 id="tools-h" className="sr-only">
            All calculators
          </h2>
          {groups.map((g) => (
            <div key={g} className="mt-6">
              <h3 className="text-xl">{g}</h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PHASE1_TOOLS.filter((t) => t.group === g).map((t) => (
                  <li key={t.slug}>
                    <a
                      href={`/${t.slug}`}
                      className={`block h-full rounded border-2 p-4 text-ink no-underline hover:border-accent ${
                        t.status === 'full' ? 'border-accent' : 'border-line'
                      }`}
                    >
                      <span className="block text-lg font-bold text-accent underline underline-offset-2">{t.name}</span>
                      <span className="mt-1 block text-muted">{t.blurb}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="why-h" className="mt-12 max-w-prose">
          <h2 id="why-h" className="text-2xl md:text-3xl">
            How these calculators work
          </h2>
          <p className="mt-4">
            Each tool uses the same math a supplier uses at the counter: measure, convert to cubic feet, add a waste
            factor, and round up to what you can actually buy. Ready-mix rounds up to the next quarter yard. Bags, sticks,
            sheets and pallets round up to the next whole one.
          </p>
          <p className="mt-4">
            Every page shows the formula under the tool, so you can check the number by hand. Prices are national
            starting points. Swap in your local quote for a real cost.
          </p>
          <p className="mt-4">
            {SITE.name} is free and supported by ads. Estimates are not a quote. Confirm quantities with your supplier
            before you order.
          </p>
        </section>
      </div>
    </>
  );
}
