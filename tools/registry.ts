/**
 * Every tool, from every cluster. Order: clusters in CLUSTERS order, tools in file order.
 * Plain data (no React) so scripts and tests can import it.
 */
import { CLUSTERS, type ClusterSlug } from '../clusters/registry';
import type { ToolDef } from './types';
import { TOOLS as homeImprovement } from './home-improvement/registry';
import { TOOLS as solar } from './solar/registry';
import { TOOLS as legal } from './legal/registry';
import { TOOLS as debt } from './debt/registry';
import { TOOLS as taxesAndPay } from './taxes-and-pay/registry';
import { TOOLS as realEstate } from './real-estate/registry';
import { TOOLS as insurance } from './insurance/registry';
import { TOOLS as trucking } from './trucking/registry';
import { TOOLS as invoicing } from './invoicing/registry';

const BY_CLUSTER: Record<ClusterSlug, ToolDef[]> = {
  'home-improvement': homeImprovement,
  solar,
  legal,
  debt,
  'taxes-and-pay': taxesAndPay,
  'real-estate': realEstate,
  insurance,
  trucking,
  invoicing,
};

export const ALL_TOOLS: ToolDef[] = CLUSTERS.flatMap((c) => BY_CLUSTER[c.slug]);

export function toolsInCluster(slug: ClusterSlug, opts: { includeStubs?: boolean } = {}): ToolDef[] {
  return BY_CLUSTER[slug].filter((t) => opts.includeStubs || t.status !== 'stub');
}
