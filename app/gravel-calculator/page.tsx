import * as content from '@/content/gravel-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('gravel-calculator', content, <CalculatorSimple toolId="gravel-calculator" />);

export { metadata };
export default Page;
