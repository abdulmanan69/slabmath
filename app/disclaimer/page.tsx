import * as content from '@/content/disclaimer.mdx';
import { makeProsePage } from '@/components/makeProsePage';

const { metadata, Page } = makeProsePage('/disclaimer', content);

export { metadata };
export default Page;
