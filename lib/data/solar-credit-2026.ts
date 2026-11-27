/**
 * Federal residential clean energy credit (IRC §25D) for systems installed in 2026.
 *
 * Public Law 119-21 (July 4, 2025, the "One Big Beautiful Bill") ended §25D for
 * expenditures made after December 31, 2025. Under §25D(e)(8)(A) an expenditure is
 * made when installation is complete, so a system finished in 2026 gets no §25D
 * credit even if it was paid for in 2025. The solar tools therefore default
 * incentives to $0 and keep a generic incentives input for state, utility or local money.
 */
import { sourced } from './sourced';

const REVIEWED = '2026-11-28';

export const RESIDENTIAL_CLEAN_ENERGY_CREDIT = sourced({
  value: {
    /** Credit rate for a homeowner-owned system with installation completed in 2026. */
    ratePct: 0,
    available: false,
    /** Last day installation could be completed and still count. */
    lastInstallDate: '2025-12-31',
    /** Rate that applied to property installed 2022 through 2025. */
    priorRatePct: 30,
  },
  year: 2026,
  source:
    'IRS, FAQs for modification of sections 25C, 25D, 25E, 30C, 30D, 45L, 45W and 179D under Public Law 119-21 (OBBB): "The credit will not be allowed for any expenditures made after December 31, 2025."',
  sourceUrl:
    'https://www.irs.gov/newsroom/faqs-for-modification-of-sections-25c-25d-25e-30c-30d-45l-45w-and-179d-under-public-law-119-21-139-stat-72-july-4-2025-commonly-known-as-the-one-big-beautiful-bill-obbb',
  reviewedOn: REVIEWED,
});
