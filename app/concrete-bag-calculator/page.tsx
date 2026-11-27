import * as content from '@/content/concrete-bag-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('concrete-bag-calculator', content, <CalculatorSimple toolId="concrete-bag-calculator" />);

export { metadata };
export default Page;
