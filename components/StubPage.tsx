import type { Metadata } from 'next';
import { Breadcrumbs } from './Breadcrumbs';
import { getTool } from '@/lib/site';
import { buildMetadata } from '@/lib/seo';

/**
 * Phase 2 placeholder. noindex, left out of the sitemap and not linked
 * from anywhere, so it can't count as thin content against the site.
 */
export function makeStubPage(slug: string, pointTo: { slug: string; why: string }) {
  const tool = getTool(slug);
  const target = getTool(pointTo.slug);
  const metadata: Metadata = buildMetadata({
    title: `${tool.name} | SlabMath`,
    description: tool.blurb,
    path: `/${slug}`,
    noindex: true,
  });

  function Page() {
    return (
      <div className="mx-auto max-w-page px-4 pb-10 pt-3">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: tool.name, path: `/${slug}` },
          ]}
        />
        <h1 className="mt-2 text-[1.75rem] sm:text-4xl">{tool.name}</h1>
        <p className="mt-3 max-w-prose text-lg">
          This one isn&apos;t built yet. {pointTo.why}
        </p>
        <p className="mt-6">
          <a href={`/${target.slug}`} className="btn-primary">
            Open the {target.name}
          </a>
        </p>
      </div>
    );
  }
  return { metadata, Page };
}
