import { SITE } from '@/lib/site';

export function SiteHeader() {
  return (
    <header className="border-b-4 border-accent bg-ink text-paper print:hidden">
      <div className="mx-auto flex h-14 max-w-page items-center justify-between px-4">
        <a href="/" className="flex items-center gap-2 text-lg font-bold text-paper no-underline">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="2" y="13" width="20" height="8" rx="1" fill="rgb(var(--accent))" />
            <rect x="5" y="4" width="14" height="7" rx="1" fill="currentColor" />
          </svg>
          {SITE.name}
        </a>
        <nav aria-label="Main">
          <a href="/#tools" className="inline-flex min-h-[44px] items-center px-2 font-bold text-paper">
            All calculators
          </a>
        </nav>
      </div>
    </header>
  );
}
