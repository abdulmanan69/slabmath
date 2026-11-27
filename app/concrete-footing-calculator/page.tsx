import * as content from '@/content/concrete-footing-calculator.mdx';
import { CalculatorSlab } from '@/components/CalculatorSlab';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('concrete-footing-calculator', content, <CalculatorSlab defaultShape="footing" />);

export { metadata };
export default Page;
