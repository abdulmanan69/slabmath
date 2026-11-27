import * as content from '@/content/privacy.mdx';
import { makeProsePage } from '@/components/makeProsePage';

const { metadata, Page } = makeProsePage('/privacy', content);

export { metadata };
export default Page;
