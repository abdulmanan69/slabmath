import { makeStubPage } from '@/components/StubPage';

// Phase 2 route. noindex until built. See DECISIONS.md.
const { metadata, Page } = makeStubPage('sonotube-calculator', {
  slug: 'fence-post-concrete-calculator',
  why: 'The fence post concrete calculator handles round holes. Pick Solid pier, no post and enter the tube diameter as the hole size.',
});

export { metadata };
export default Page;
