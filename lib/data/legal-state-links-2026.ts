/**
 * Official links by state, checked 2026-11-28: the state child support
 * calculator (or the official guideline/worksheet page where the state runs no
 * online calculator), and the alimony/maintenance statute. The child support
 * and alimony calculators show these instead of a number for states they
 * don't implement. Some state sites block automated checks; those were
 * verified through 2025-2026 Wayback Machine captures of the same URL.
 * Where a state's official free code is hosted by LexisNexis with no stable
 * section link (AR, GA, MS, TN) or by a database with no deep link (NJ), the
 * link is the code's landing page and the citation names the section.
 *
 * The links live in legal-child-support-links-2026.ts and
 * legal-alimony-statutes-2026.ts, one module per calculator, so each page
 * bundles only the table it uses. This module holds the state list and the
 * shared link helper.
 */
import { sourced, type Sourced } from './sourced';

const REVIEWED = '2026-11-28';

export interface StateRow {
  code: string;
  name: string;
}

export const STATES: StateRow[] = [
  { code: 'AL', name: 'Alabama' },
  { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },
  { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },
  { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },
  { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },
  { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },
  { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },
  { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },
  { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },
  { code: 'WY', name: 'Wyoming' },
];

export type Link = Sourced<{ label: string }>;

export const link = (sourceUrl: string, label: string): Link =>
  sourced({ value: { label }, year: 2026, source: label, sourceUrl, reviewedOn: REVIEWED });
