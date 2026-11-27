import * as content from '@/content/drywall-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('drywall-calculator', content, <CalculatorSimple toolId="drywall-calculator" />);

export { metadata };
export default Page;
