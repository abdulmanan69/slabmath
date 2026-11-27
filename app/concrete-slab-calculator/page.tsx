import Content, { faqs, meta, sources } from '@/content/concrete-slab-calculator.mdx';
import { CalculatorSlab } from '@/components/CalculatorSlab';
import { ToolLayout } from '@/components/ToolLayout';
import { getTool } from '@/lib/site';
import { buildMetadata } from '@/lib/seo';

const tool = getTool('concrete-slab-calculator');

export const metadata = buildMetadata({
  title: meta.title,
  description: meta.description,
  path: `/${tool.slug}`,
  og: tool.slug,
});

export default function Page() {
  return (
    <ToolLayout
      tool={tool}
      h1={meta.h1}
      subhead={meta.subhead}
      description={meta.description}
      calculator={<CalculatorSlab />}
      faqs={faqs}
      sources={sources}
    >
      <Content />
    </ToolLayout>
  );
}
