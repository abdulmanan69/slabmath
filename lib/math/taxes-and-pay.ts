/**
 * Pay and tax math for the taxes-and-pay cluster, re-exported in one place for tests.
 * Calculator configs import the per-tool module directly (paycheck.ts, contractor.ts,
 * pay-convert.ts, overtime.ts, crypto-tax.ts) so each page bundles only the data it uses.
 * Federal income tax here is an annualized bracket estimate, not the full
 * IRS Pub 15-T withholding method.
 */
export * from './tax-core';
export * from './tax-state';
export * from './paycheck';
export * from './contractor';
export * from './pay-convert';
export * from './overtime';
export * from './crypto-tax';
