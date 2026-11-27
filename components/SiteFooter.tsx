import { SITE, STATIC_PAGES, liveClusters } from '@/lib/site';

export function SiteFooter() {
  const year = new Date(SITE.updated).getFullYear();
  const clusters = liveClusters();
  return (
    <footer className="mt-16 border-t-4 border-accent bg-ink text-paper print:hidden">
      <div className="mx-auto grid max-w-page gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="text-lg font-bold">{SITE.name}</p>
          <p className="mt-2 text-paper/80">{SITE.tagline}. The math runs in your browser.</p>
          <p className="mt-4 font-bold">Estimates are not a quote, and not financial, tax or legal advice.</p>
        </div>
        <nav aria-label="Calculator categories">
          <p className="font-bold">Calculators</p>
          <ul className="mt-2 grid grid-cols-1 gap-x-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            {clusters.map((c) => (
              <li key={c.slug}>
                <a href={`/${c.slug}`} className="inline-block py-1.5 text-paper">
                  {c.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Site">
          <p className="font-bold">Site</p>
          <ul className="mt-2">
            {STATIC_PAGES.filter((p) => p.footer).map((p) => (
              <li key={p.path}>
                <a href={p.path} className="inline-block py-1.5 text-paper">
                  {p.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-paper/20">
        <p className="mx-auto max-w-page px-4 py-4 text-sm text-paper/80">
          © {year} {SITE.name}. Estimates only. Verify with your supplier, employer, plan, lender or a licensed
          professional.
        </p>
      </div>
    </footer>
  );
}
