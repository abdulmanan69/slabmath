'use client';

import { CalculatorSimple } from '@/components/CalculatorSimple';
import { CONFIGS } from './configs';

/** Client wrapper so each page bundles only its own cluster's configs. */
export default function Calculator({ slug }: { slug: string }) {
  const config = CONFIGS[slug];
  if (!config) throw new Error(`No calculator config for ${slug}`);
  return <CalculatorSimple slug={slug} config={config} />;
}
