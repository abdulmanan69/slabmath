import type { Metadata } from 'next';
import { PHASE1_TOOLS } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Page not found | SlabMath' },
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="mx-auto max-w-page px-4 py-10">
      <h1 className="text-[1.75rem] sm:text-4xl">That page isn&apos;t here</h1>
      <p className="mt-3 max-w-prose text-lg text-muted">
        The link may be old or mistyped. The calculator you want is probably one of these.
      </p>
      <ul className="mt-6 grid gap-2 sm:grid-cols-2">
        {PHASE1_TOOLS.map((t) => (
          <li key={t.slug}>
            <a href={`/${t.slug}`} className="inline-block py-1 font-bold">
              {t.name}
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
