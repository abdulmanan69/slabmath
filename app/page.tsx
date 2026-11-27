import { JsonLd } from '@/components/JsonLd';
import { SITE, liveClusters, toolsInCluster, LIVE_TOOLS } from '@/lib/site';
import { buildMetadata, websiteLd } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'ToolCrate: Free Calculators for Home, Money & Taxes',
  description:
    'Free calculators for concrete, solar, debt payoff, paychecks, rental property, HSAs, trucking and invoices. Real formulas, cited sources, no sign-up.',
  path: '/',
  og: 'home',
});

export default function Home() {
  const clusters = liveClusters();
  return (
    <>
      <JsonLd data={websiteLd()} />
      <div className="mx-auto max-w-page px-4 pb-8 pt-6">
        <h1 className="text-[1.75rem] sm:text-4xl md:text-5xl">Free calculators that show their math</h1>
        <p className="mt-3 max-w-prose text-lg text-muted">
          {LIVE_TOOLS.length} calculators for home projects, money, pay and taxes. Every page shows the formula and cites
          its sources. The math runs in your browser, and nothing you type leaves your device.
        </p>

        <section id="tools" aria-labelledby="tools-h" className="mt-8 scroll-mt-4">
          <h2 id="tools-h" className="text-2xl md:text-3xl">
            Pick a category
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {clusters.map((c) => {
              const tools = toolsInCluster(c.slug);
              return (
                <li key={c.slug} className="flex flex-col rounded border-2 border-line p-4">
                  <a href={`/${c.slug}`} className="text-xl font-bold">
                    {c.name}
                  </a>
                  <p className="mt-1 text-muted">{c.blurb}</p>
                  <ul className="mt-3 space-y-1">
                    {tools.slice(0, 4).map((t) => (
                      <li key={t.slug}>
                        <a href={`/${t.slug}`} className="inline-block py-1">
                          {t.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {tools.length > 4 ? (
                    <a href={`/${c.slug}`} className="mt-auto inline-block pt-3 font-bold">
                      All {tools.length} {c.name.toLowerCase()} calculators
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="why-h" className="mt-12 max-w-prose">
          <h2 id="why-h" className="text-2xl md:text-3xl">
            How these calculators work
          </h2>
          <p className="mt-4">
            Each tool uses the same math a professional would: a supplier at the counter, a payroll clerk, a lender, an
            underwriter. Quantities you buy round up, so you never come up short. Money figures show both the exact number
            and what it means for you.
          </p>
          <p className="mt-4">
            Tax limits, rates and state rules change every year. Pages that depend on them say which year they use, link the
            official source, and show when we last checked. Prices are national starting points. Swap in your own quote for a
            real number.
          </p>
          <p className="mt-4">
            {SITE.name} is free and supported by ads. These are estimates, not quotes or professional advice.
          </p>
        </section>
      </div>
    </>
  );
}
