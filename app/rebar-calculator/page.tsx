import { makeStubPage } from '@/components/StubPage';

// Phase 2 route. noindex until built. See DECISIONS.md.
const { metadata, Page } = makeStubPage('rebar-calculator', {
  slug: 'concrete-slab-calculator',
  why: 'The concrete slab calculator already counts rebar sticks for a grid at 12, 18 or 24 inches on center.',
});

export { metadata };
export default Page;
