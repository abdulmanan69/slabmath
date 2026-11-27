import type { Metadata } from 'next';
import { SITE, absoluteUrl } from './site';

export interface PageMeta {
  title: string;
  description: string;
  /** Path without trailing slash, e.g. "/concrete-slab-calculator". "/" for home. */
  path: string;
  /** OG image basename in /public/og, without extension. */
  og?: string;
  noindex?: boolean;
}

export interface FaqItem {
  q: string;
  a: string;
}

export function buildMetadata(meta: PageMeta): Metadata {
  const url = absoluteUrl(meta.path);
  const image = `/og/${meta.og ?? 'default'}.png`;
  return {
    title: { absolute: meta.title },
    description: meta.description,
    alternates: { canonical: url },
    robots: meta.noindex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: 'website',
      url,
      siteName: SITE.name,
      locale: SITE.locale,
      title: meta.title,
      description: meta.description,
      images: [{ url: image, width: 1200, height: 630, alt: meta.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: meta.title,
      description: meta.description,
      images: [image],
    },
  };
}

const publisher = {
  '@type': 'Organization',
  name: SITE.name,
  url: SITE.url,
} as const;

export function webApplicationLd(opts: { name: string; path: string; description: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: opts.name,
    url: absoluteUrl(opts.path),
    description: opts.description,
    // Google's documented value is "UtilitiesApplication". See DECISIONS.md #9.
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript. Works in any modern browser.',
    isAccessibleForFree: true,
    inLanguage: 'en-US',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher,
  };
}

export function faqPageLd(faqs: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbLd(crumbs: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

export function websiteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url: SITE.url,
    inLanguage: 'en-US',
    publisher,
  };
}
