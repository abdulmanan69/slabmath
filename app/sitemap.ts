import type { MetadataRoute } from 'next';
import { LIVE_TOOLS, STATIC_PAGES, SITE, absoluteUrl, liveClusters } from '@/lib/site';

export const dynamic = 'force-static';

// Stubs are noindex and left out. No tag, author or pagination URLs exist.
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(`${SITE.updated}T00:00:00Z`);
  return [
    { url: absoluteUrl('/'), lastModified, changeFrequency: 'weekly', priority: 1 },
    ...liveClusters().map((c) => ({
      url: absoluteUrl(`/${c.slug}`),
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
    ...LIVE_TOOLS.map((t) => ({
      url: absoluteUrl(`/${t.slug}`),
      lastModified,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...STATIC_PAGES.map((p) => ({
      url: absoluteUrl(p.path),
      lastModified,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];
}
