import * as content from '@/content/fence-post-concrete-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('fence-post-concrete-calculator', content, <CalculatorSimple toolId="fence-post-concrete-calculator" />);

export { metadata };
export default Page;
