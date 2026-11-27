import { relatedTools } from '@/lib/site';

export function RelatedTools({ slug }: { slug: string }) {
  const tools = relatedTools(slug);
  if (tools.length === 0) return null;
  return (
    <section aria-labelledby="related" className="mt-12 print:hidden">
      <h2 id="related" className="text-2xl md:text-3xl">
        Related calculators
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {tools.map((t) => (
          <li key={t.slug}>
            <a
              href={`/${t.slug}`}
              className="block h-full rounded border-2 border-line p-4 text-ink no-underline hover:border-accent"
            >
              <span className="block font-bold text-accent underline underline-offset-2">{t.anchor}</span>
              <span className="mt-1 block text-muted">{t.blurb}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
