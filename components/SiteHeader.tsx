import { SITE, liveClusters } from '@/lib/site';

/** Crate mark: inline SVG, no icon library. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="2" y="6" width="20" height="15" rx="1.5" fill="rgb(var(--accent))" />
      <path d="M2 11h20M2 16h20" stroke="rgb(var(--ink))" strokeWidth="1.5" />
      <rect x="6" y="2" width="12" height="4" rx="1" fill="currentColor" />
    </svg>
  );
}

export function SiteHeader() {
  const clusters = liveClusters();
  return (
    <header className="relative border-b-4 border-accent bg-ink text-paper print:hidden">
      <div className="mx-auto flex h-14 max-w-page items-center justify-between gap-3 px-4">
        <a href="/" className="flex items-center gap-2 text-lg font-bold text-paper no-underline">
          <Logo />
          {SITE.name}
        </a>
        <nav aria-label="Main">
          {/* <details> works with JavaScript off. */}
          <details className="group">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-1 px-2 font-bold [&::-webkit-details-marker]:hidden">
              Calculators
              <span aria-hidden="true" className="transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <ul className="absolute right-0 top-full z-50 w-full border-b-4 border-accent bg-ink px-4 pb-4 pt-2 sm:right-4 sm:w-72 sm:rounded-b sm:border-x-4">
              {clusters.map((c) => (
                <li key={c.slug}>
                  <a href={`/${c.slug}`} className="block py-2 text-paper">
                    {c.name}
                  </a>
                </li>
              ))}
              <li className="mt-1 border-t border-paper/20 pt-1">
                <a href="/sitemap" className="block py-2 text-paper">
                  All calculators
                </a>
              </li>
            </ul>
          </details>
        </nav>
      </div>
    </header>
  );
}
