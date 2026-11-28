import createMDX from '@next/mdx';
import remarkGfm from 'remark-gfm';

const withMDX = createMDX({
  options: {
    remarkPlugins: [remarkGfm],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static HTML export. No server, no API routes. Output lands in /out.
  output: 'export',
  // /concrete-slab-calculator, not /concrete-slab-calculator/. Hosts 308 the slash variant.
  trailingSlash: false,
  images: { unoptimized: true },
  pageExtensions: ['ts', 'tsx'],
  reactStrictMode: true,
  poweredByHeader: false,
  // Always define the optional analytics vars, even as ''. An undefined
  // NEXT_PUBLIC_* var is left as `process.env.X` in client code, which makes
  // webpack ship a `process` polyfill on every page.
  env: {
    NEXT_PUBLIC_CF_BEACON_TOKEN: process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ?? '',
    NEXT_PUBLIC_PLAUSIBLE_DOMAIN: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '',
  },
};

export default withMDX(nextConfig);
