import * as content from '@/content/paver-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('paver-calculator', content, <CalculatorSimple toolId="paver-calculator" />);

export { metadata };
export default Page;
