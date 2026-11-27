import * as content from '@/content/paint-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('paint-calculator', content, <CalculatorSimple toolId="paint-calculator" />);

export { metadata };
export default Page;
