import { PHASE1_TOOLS, SITE, STATIC_PAGES } from '@/lib/site';

export function SiteFooter() {
  const year = new Date(SITE.updated).getFullYear();
  return (
    <footer className="mt-16 border-t-4 border-accent bg-ink text-paper print:hidden">
      <div className="mx-auto grid max-w-page gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="text-lg font-bold">{SITE.name}</p>
          <p className="mt-2 text-paper/80">Free concrete and hardscape calculators. The math runs in your browser.</p>
          <p className="mt-4 font-bold">Estimates are not a quote.</p>
        </div>
        <nav aria-label="Calculators">
          <p className="font-bold">Calculators</p>
          <ul className="mt-2 grid grid-cols-1 gap-x-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            {PHASE1_TOOLS.map((t) => (
              <li key={t.slug}>
                <a href={`/${t.slug}`} className="inline-block py-1.5 text-paper">
                  {t.name.replace(' Calculator', '')}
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
          © {year} {SITE.name}. Estimates only. Verify quantities and prices with your local supplier.
        </p>
      </div>
    </footer>
  );
}
