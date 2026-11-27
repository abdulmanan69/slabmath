import * as content from '@/content/terms.mdx';
import { makeProsePage } from '@/components/makeProsePage';

const { metadata, Page } = makeProsePage('/terms', content);

export { metadata };
export default Page;
