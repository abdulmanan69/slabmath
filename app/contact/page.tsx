import * as content from '@/content/contact.mdx';
import { makeProsePage } from '@/components/makeProsePage';

const { metadata, Page } = makeProsePage('/contact', content);

export { metadata };
export default Page;
