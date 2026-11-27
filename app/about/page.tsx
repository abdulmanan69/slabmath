import * as content from '@/content/about.mdx';
import { makeProsePage } from '@/components/makeProsePage';

const { metadata, Page } = makeProsePage('/about', content);

export { metadata };
export default Page;
