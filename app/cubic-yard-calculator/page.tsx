import { makeStubPage } from '@/components/StubPage';

// Phase 2 route. noindex until built. See DECISIONS.md.
const { metadata, Page } = makeStubPage('cubic-yard-calculator', {
  slug: 'gravel-calculator',
  why: 'The gravel calculator does the same length x width x depth math and gives cubic yards for any material.',
});

export { metadata };
export default Page;
