import * as content from '@/content/mulch-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('mulch-calculator', content, <CalculatorSimple toolId="mulch-calculator" />);

export { metadata };
export default Page;
