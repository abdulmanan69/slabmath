import type { ReactNode } from 'react';
import { SITE, getCluster, type Tool } from '@/lib/site';
import { breadcrumbLd, faqPageLd, webApplicationLd, type FaqItem } from '@/lib/seo';
import { AdSlot } from './AdSlot';
import { Breadcrumbs } from './Breadcrumbs';
import { FAQ } from './FAQ';
import { JsonLd } from './JsonLd';
import { RelatedTools } from './RelatedTools';

interface Props {
  tool: Tool;
  h1: string;
  subhead: string;
  description: string;
  /** The interactive tool. Server-rendered with defaults, hydrated on the client. */
  calculator: ReactNode;
  /** MDX copy. */
  children: ReactNode;
  faqs?: FaqItem[];
  sources?: { label: string; href?: string }[];
  /** Tax or rule year the figures on this page use. Shown under the H1. */
  dataYear?: number;
}

const updatedLabel = new Date(`${SITE.updated}T12:00:00Z`).toLocaleDateString('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

export function ToolLayout({ tool, h1, subhead, description, calculator, children, faqs, sources, dataYear }: Props) {
  const path = `/${tool.slug}`;
  const hub = getCluster(tool.cluster);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: hub.name, path: `/${hub.slug}` },
    { name: tool.name, path },
  ];

  return (
    <>
      <JsonLd data={webApplicationLd({ name: tool.name, path, description })} />
      <JsonLd data={breadcrumbLd(crumbs)} />
      {faqs && faqs.length > 0 ? <JsonLd data={faqPageLd(faqs)} /> : null}

      <div className="mx-auto max-w-page px-4 pb-24 pt-3 lg:pb-8">
        <Breadcrumbs crumbs={crumbs} />
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
          <article className="min-w-0">
            <header className="mt-2">
              <h1 className="text-[1.75rem] sm:text-4xl md:text-5xl">{h1}</h1>
              <p className="mt-2 max-w-prose text-lg text-muted">{subhead}</p>
              {dataYear ? (
                <p className="mt-2 text-sm font-bold text-success">
                  Uses {dataYear} figures · checked <time dateTime={SITE.updated}>{updatedLabel}</time> · sources at the
                  bottom
                </p>
              ) : null}
            </header>

            <div className="mt-4">{calculator}</div>

            {/* Below the fold on load: let the browser skip its style/layout until it scrolls near. */}
            <div className="print:hidden [contain-intrinsic-size:auto_4000px] [content-visibility:auto]">
              {children}

              {faqs && faqs.length > 0 ? (
                <>
                  <AdSlot variant="leaderboard" />
                  <FAQ items={faqs} />
                </>
              ) : null}

              <RelatedTools slug={tool.slug} />

              <section aria-labelledby="sources-h" className="mt-12 border-t-2 border-line pt-6 text-sm text-muted">
                <h2 id="sources-h" className="text-lg text-ink">
                  Sources
                </h2>
                {sources && sources.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {sources.map((s) => (
                      <li key={s.label}>
                        {s.href ? (
                          <a href={s.href} rel="noopener" className="text-muted">
                            {s.label}
                          </a>
                        ) : (
                          s.label
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="mt-3">
                  Reviewed by {SITE.reviewer.name}. {SITE.reviewer.role}. Last updated{' '}
                  <time dateTime={SITE.updated}>{updatedLabel}</time>.
                </p>
                <p className="mt-2">
                  {tool.cluster === 'home-improvement'
                    ? 'Estimates only. Site conditions vary, so confirm quantities and prices with your local supplier before you order.'
                    : 'Estimates only, not financial, tax, legal or insurance advice. Your real numbers depend on details this tool can’t see. Check with the agency, plan, lender or a licensed professional before you act.'}{' '}
                  See the <a href="/disclaimer" className="text-muted">disclaimer</a>.
                </p>
              </section>
            </div>
          </article>

          <div className="hidden lg:block print:hidden">
            <div className="sticky top-4 mt-2">
              <AdSlot variant="sidebar" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
