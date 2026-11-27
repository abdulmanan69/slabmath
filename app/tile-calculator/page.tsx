import * as content from '@/content/tile-calculator.mdx';
import { CalculatorSimple } from '@/components/CalculatorSimple';
import { makeToolPage } from '@/components/makeToolPage';

const { metadata, Page } = makeToolPage('tile-calculator', content, <CalculatorSimple toolId="tile-calculator" />);

export { metadata };
export default Page;
