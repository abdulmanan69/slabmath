import type { Metadata } from 'next';
import { Breadcrumbs } from './Breadcrumbs';
import { getCluster, getTool, toolsInCluster } from '@/lib/site';
import { buildMetadata } from '@/lib/seo';

/**
 * Placeholder for a registered tool that isn't built yet. noindex, left out of
 * the sitemap and not linked from anywhere, so it can't count as thin content.
 */
export function makeStubPage(slug: string) {
  const tool = getTool(slug);
  const hub = getCluster(tool.cluster);
  const metadata: Metadata = buildMetadata({
    title: `${tool.name} | ToolCrate`,
    description: tool.blurb,
    path: `/${slug}`,
    noindex: true,
  });

  function Page() {
    const alternatives = toolsInCluster(tool.cluster).slice(0, 4);
    return (
      <div className="mx-auto max-w-page px-4 pb-10 pt-3">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: hub.name, path: `/${hub.slug}` },
            { name: tool.name, path: `/${slug}` },
          ]}
        />
        <h1 className="mt-2 text-[1.75rem] sm:text-4xl">{tool.name}</h1>
        <p className="mt-3 max-w-prose text-lg">This one isn&apos;t built yet. These {hub.name.toLowerCase()} calculators are:</p>
        <ul className="mt-4 space-y-2">
          {alternatives.map((t) => (
            <li key={t.slug}>
              <a href={`/${t.slug}`} className="font-bold">
                {t.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return { metadata, Page };
}
