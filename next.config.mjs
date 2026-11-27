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
};

export default withMDX(nextConfig);
