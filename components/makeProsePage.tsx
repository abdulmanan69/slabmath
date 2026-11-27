import type { ComponentType } from 'react';
import type { Metadata } from 'next';
import { Breadcrumbs } from './Breadcrumbs';
import { JsonLd } from './JsonLd';
import { breadcrumbLd, buildMetadata } from '@/lib/seo';

interface ProseModule {
  default: ComponentType;
  meta: { title: string; description: string; h1: string; subhead?: string };
}

/** About, contact, legal pages: breadcrumbs, H1, MDX body. */
export function makeProsePage(path: string, mod: ProseModule) {
  const metadata: Metadata = buildMetadata({
    title: mod.meta.title,
    description: mod.meta.description,
    path,
  });
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: mod.meta.h1, path },
  ];
  const Content = mod.default;

  function Page() {
    return (
      <div className="mx-auto max-w-page px-4 pb-10 pt-3">
        <JsonLd data={breadcrumbLd(crumbs)} />
        <Breadcrumbs crumbs={crumbs} />
        <article className="min-w-0">
          <h1 className="mt-2 text-[1.75rem] sm:text-4xl">{mod.meta.h1}</h1>
          {mod.meta.subhead ? <p className="mt-2 max-w-prose text-lg text-muted">{mod.meta.subhead}</p> : null}
          <Content />
        </article>
      </div>
    );
  }
  return { metadata, Page };
}
