import { Breadcrumbs } from '@/components/Breadcrumbs';
import { STATIC_PAGES, liveClusters, toolsInCluster } from '@/lib/site';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Site Map | ToolCrate',
  description:
    'Every ToolCrate page in one list: home, solar, debt, pay and tax, rental, insurance, trucking and invoicing calculators, plus about and legal pages.',
  path: '/sitemap',
});

export default function SitemapPage() {
  return (
    <div className="mx-auto max-w-page px-4 pb-10 pt-3">
      <Breadcrumbs
        crumbs={[
          { name: 'Home', path: '/' },
          { name: 'Site Map', path: '/sitemap' },
        ]}
      />
      <h1 className="mt-2 text-[1.75rem] sm:text-4xl">Site map</h1>
      <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {liveClusters().map((c) => (
          <section key={c.slug} aria-labelledby={`sm-${c.slug}`}>
            <h2 id={`sm-${c.slug}`} className="text-xl">
              <a href={`/${c.slug}`}>{c.name}</a>
            </h2>
            <ul className="mt-2">
              {toolsInCluster(c.slug).map((t) => (
                <li key={t.slug}>
                  <a href={`/${t.slug}`} className="inline-block py-1.5">
                    {t.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section aria-labelledby="sm-site">
          <h2 id="sm-site" className="text-xl">
            Site
          </h2>
          <ul className="mt-2">
            <li>
              <a href="/" className="inline-block py-1.5">
                Home
              </a>
            </li>
            {STATIC_PAGES.filter((p) => p.path !== '/sitemap').map((p) => (
              <li key={p.path}>
                <a href={p.path} className="inline-block py-1.5">
                  {p.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
