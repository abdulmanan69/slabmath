import type { Metadata } from 'next';
import { liveClusters } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Page not found | ToolCrate' },
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="mx-auto max-w-page px-4 py-10">
      <h1 className="text-[1.75rem] sm:text-4xl">That page isn&apos;t here</h1>
      <p className="mt-3 max-w-prose text-lg text-muted">
        The link may be old or mistyped. The calculator you want is probably in one of these.
      </p>
      <ul className="mt-6 grid gap-2 sm:grid-cols-2">
        {liveClusters().map((c) => (
          <li key={c.slug}>
            <a href={`/${c.slug}`} className="inline-block py-1 font-bold">
              {c.name}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-8">
        <a href="/" className="btn-primary">
          Go to the home page
        </a>
      </p>
    </div>
  );
}
