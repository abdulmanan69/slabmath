import * as content from '@/content/concrete-steps-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('concrete-steps-calculator', content, <CalculatorSimple toolId="concrete-steps-calculator" />);

export { metadata };
export default Page;
