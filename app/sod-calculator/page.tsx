import * as content from '@/content/sod-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('sod-calculator', content, <CalculatorSimple toolId="sod-calculator" />);

export { metadata };
export default Page;
