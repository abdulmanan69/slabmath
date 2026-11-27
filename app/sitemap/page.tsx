import { Breadcrumbs } from '@/components/Breadcrumbs';
import { PHASE1_TOOLS, STATIC_PAGES } from '@/lib/site';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Site Map | SlabMath',
  description:
    'Every SlabMath page in one list: concrete, landscape and interior material calculators, plus about, contact, privacy, terms and the disclaimer.',
  path: '/sitemap',
});

const groups = ['Concrete', 'Landscape', 'Interior'] as const;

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
      <div className="mt-6 grid gap-8 md:grid-cols-4">
        {groups.map((g) => (
          <section key={g} aria-labelledby={`sm-${g}`}>
            <h2 id={`sm-${g}`} className="text-xl">
              {g} calculators
            </h2>
            <ul className="mt-2">
              {PHASE1_TOOLS.filter((t) => t.group === g).map((t) => (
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
