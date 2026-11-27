import type { FaqItem } from '@/lib/seo';

/** Visible FAQ. The same array feeds the FAQPage JSON-LD, so markup and schema can't drift. */
export function FAQ({ items, heading = 'Frequently asked questions' }: { items: FaqItem[]; heading?: string }) {
  return (
    <section aria-labelledby="faq" className="mt-12">
      <h2 id="faq" className="text-2xl md:text-3xl">
        {heading}
      </h2>
      <div className="mt-4 divide-y-2 divide-line border-y-2 border-line">
        {items.map((f) => (
          <div key={f.q} className="py-5">
            <h3 className="text-lg">{f.q}</h3>
            <p className="mt-2 max-w-prose">{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
