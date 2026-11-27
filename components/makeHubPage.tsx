import type { ComponentType } from 'react';
import type { Metadata } from 'next';
import { AdSlot } from './AdSlot';
import { Breadcrumbs } from './Breadcrumbs';
import { FAQ } from './FAQ';
import { JsonLd } from './JsonLd';
import { getCluster, liveClusters, toolsInCluster, absoluteUrl, SITE, type ClusterSlug } from '@/lib/site';
import { breadcrumbLd, buildMetadata, faqPageLd, type FaqItem } from '@/lib/seo';

interface HubModule {
  default: ComponentType;
  meta: { title: string; description: string; h1: string; subhead: string };
  faqs?: FaqItem[];
}

/** Hub (cluster) page: every tool in the cluster, grouped, then the hub guide copy. */
export function makeHubPage(slug: ClusterSlug, mod: HubModule) {
  const cluster = getCluster(slug);
  const path = `/${slug}`;
  const metadata: Metadata = buildMetadata({
    title: mod.meta.title,
    description: mod.meta.description,
    path,
    og: `hub-${slug}`,
  });
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: cluster.name, path },
  ];
  const Content = mod.default;

  function Page() {
    const tools = toolsInCluster(slug);
    const groups = cluster.groups.length
      ? [...cluster.groups.map((g) => ({ name: g, tools: tools.filter((t) => t.group === g) })),
          { name: 'More', tools: tools.filter((t) => !t.group || !cluster.groups.includes(t.group)) }]
      : [{ name: '', tools }];
    const others = liveClusters().filter((c) => c.slug !== slug);
    const collectionLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: mod.meta.h1,
      url: absoluteUrl(path),
      description: mod.meta.description,
      isPartOf: { '@type': 'WebSite', name: SITE.name, url: SITE.url },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: tools.map((t, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: absoluteUrl(`/${t.slug}`),
          name: t.name,
        })),
      },
    };

    return (
      <div className="mx-auto max-w-page px-4 pb-10 pt-3">
        <JsonLd data={collectionLd} />
        <JsonLd data={breadcrumbLd(crumbs)} />
        {mod.faqs?.length ? <JsonLd data={faqPageLd(mod.faqs)} /> : null}
        <Breadcrumbs crumbs={crumbs} />
        <h1 className="mt-2 text-[1.75rem] sm:text-4xl md:text-5xl">{mod.meta.h1}</h1>
        <p className="mt-2 max-w-prose text-lg text-muted">{mod.meta.subhead}</p>

        <section aria-labelledby="hub-tools" className="mt-6">
          <h2 id="hub-tools" className="sr-only">
            {cluster.name} calculators
          </h2>
          {groups
            .filter((g) => g.tools.length)
            .map((g) => (
              <div key={g.name || 'all'} className="mt-5">
                {g.name ? <h3 className="text-xl">{g.name}</h3> : null}
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {g.tools.map((t) => (
                    <li key={t.slug}>
                      <a
                        href={`/${t.slug}`}
                        className="block h-full rounded border-2 border-line p-4 text-ink no-underline hover:border-accent"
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

        <AdSlot variant="in-content" />

        <article className="min-w-0 [contain-intrinsic-size:auto_3000px] [content-visibility:auto]">
          <Content />
          {mod.faqs?.length ? <FAQ items={mod.faqs} /> : null}
        </article>

        {others.length ? (
          <nav aria-labelledby="other-hubs" className="mt-12 border-t-2 border-line pt-6">
            <h2 id="other-hubs" className="text-2xl">
              More free calculators
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {others.map((c) => (
                <li key={c.slug}>
                  <a href={`/${c.slug}`} className="inline-flex min-h-[44px] items-center rounded border-2 border-line px-3 font-bold no-underline hover:border-accent">
                    {c.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    );
  }
  return { metadata, Page };
}
