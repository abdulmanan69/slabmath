import { makeStubPage } from '@/components/StubPage';

// Phase 2 route. noindex until built. See DECISIONS.md.
const { metadata, Page } = makeStubPage('concrete-cost-per-yard', {
  slug: 'concrete-slab-calculator',
  why: 'The concrete slab calculator prices bagged and ready-mix concrete for your exact pour, and its cost section lists typical US prices per yard.',
});

export { metadata };
export default Page;
