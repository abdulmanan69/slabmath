import type { ComponentType, ReactNode } from 'react';
import type { Metadata } from 'next';
import { ToolLayout } from './ToolLayout';
import { getTool } from '@/lib/site';
import { buildMetadata, type FaqItem } from '@/lib/seo';

interface ContentModule {
  default: ComponentType;
  meta: { title: string; description: string; h1: string; subhead: string; dataYear?: number };
  faqs?: FaqItem[];
  sources?: { label: string; href?: string }[];
}

/**
 * Builds metadata + page component for a tool route from its MDX content module.
 * The route passes its own calculator element so each page bundles only the client code it uses.
 */
export function makeToolPage(slug: string, mod: ContentModule, calculator: ReactNode) {
  const tool = getTool(slug);
  const metadata: Metadata = buildMetadata({
    title: mod.meta.title,
    description: mod.meta.description,
    path: `/${slug}`,
    og: slug,
    noindex: tool.status === 'stub',
  });
  const Content = mod.default;
  function Page() {
    return (
      <ToolLayout
        tool={tool}
        h1={mod.meta.h1}
        subhead={mod.meta.subhead}
        description={mod.meta.description}
        calculator={calculator}
        faqs={mod.faqs}
        sources={mod.sources}
        dataYear={mod.meta.dataYear}
      >
        <Content />
      </ToolLayout>
    );
  }
  return { metadata, Page };
}
