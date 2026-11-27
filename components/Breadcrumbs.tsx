import type { Crumb } from '@/lib/seo';

/**
 * One line, always. A crumb trail that wraps can change line count when the
 * web font swaps in and push the whole page down (CLS). The last crumb
 * truncates instead; the full trail is still in the accessible name.
 */
export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="print:hidden">
      <ol className="flex min-h-[1.5rem] flex-nowrap items-center gap-x-2 overflow-hidden whitespace-nowrap text-sm text-muted">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.path} className={last ? 'min-w-0 truncate' : 'flex shrink-0 items-center gap-2'}>
              {last ? (
                <span aria-current="page">{c.name}</span>
              ) : (
                <>
                  <a href={c.path} className="text-muted">
                    {c.name}
                  </a>
                  <span aria-hidden="true">/</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
