/**
 * Severance, child support and alimony math, re-exported in one place for tests.
 * Calculator configs import the per-tool module directly (severance.ts,
 * child-support.ts, alimony.ts) so each page bundles only its own data tables.
 */
export * from './severance';
export * from './child-support';
export * from './alimony';
export { stateName } from './legal-common';
