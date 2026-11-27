import type { MetadataRoute } from 'next';
import { STATIC_PAGES, TOOLS, absoluteUrl, SITE } from '@/lib/site';

export const dynamic = 'force-static';

// Stubs (phase 2) are noindex and left out. No tag, author or pagination URLs exist.
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(`${SITE.updated}T00:00:00Z`);
  return [
    { url: absoluteUrl('/'), lastModified, changeFrequency: 'monthly', priority: 1 },
    ...TOOLS.filter((t) => t.status !== 'stub').map((t) => ({
      url: absoluteUrl(`/${t.slug}`),
      lastModified,
      changeFrequency: 'monthly' as const,
      priority: t.status === 'full' ? 0.9 : 0.7,
    })),
    ...STATIC_PAGES.map((p) => ({
      url: absoluteUrl(p.path),
      lastModified,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];
}
