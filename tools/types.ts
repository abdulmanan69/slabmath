/**
 * Types shared by every tool. A tool = one registry entry (tools/<cluster>/registry.ts),
 * one calculator config (tools/<cluster>/configs.ts) and one MDX file (content/<slug>.mdx).
 * Routes are generated from the registry by scripts/gen-routes.ts.
 */
import type { ClusterSlug } from '../clusters/registry';

/** full = finished copy (800+ words, 8 FAQs); stub = noindex placeholder. */
export type ToolStatus = 'full' | 'stub';

/**
 * Which calculator renders the tool:
 * - 'simple': generic CalculatorSimple driven by tools/<cluster>/configs.ts (default)
 * - 'slab' | 'footing': the flagship concrete calculator
 * - { custom: 'FileName' }: default export of tools/<cluster>/FileName.tsx, props { slug }
 */
export type CalcKind = 'simple' | 'slab' | 'footing' | { custom: string };

export interface ToolDef {
  slug: string;
  name: string;
  /** One line for hub cards and related-tool cards. */
  blurb: string;
  /** Descriptive internal-link text. Never "click here". */
  anchor: string;
  cluster: ClusterSlug;
  /** Sub-group on the hub. Must be one of the cluster's groups, if it has any. */
  group?: string;
  /** 3-4 sibling slugs, same cluster preferred. */
  related: string[];
  status: ToolStatus;
  calc?: CalcKind;
}

/* ---------------- Generic calculator config ---------------- */

export type Rule = 'positive' | 'nonneg' | 'int-positive' | 'int-nonneg' | 'any';

export interface NumberField {
  kind: 'number';
  id: string;
  label: string;
  /** Visible suffix, e.g. 'ft', '%', 'mi'. */
  unit?: string;
  /** Read by screen readers after the label, e.g. 'percent'. */
  unitSpoken?: string;
  /** Visible prefix, e.g. '$'. */
  prefix?: string;
  default: string;
  rule: Rule;
  /** Optional inclusive bounds, checked after the rule. */
  min?: number;
  max?: number;
  hint?: string;
  /** Leave blank allowed; parsed as this value. */
  optionalAs?: number;
}

export interface SelectField {
  kind: 'select';
  id: string;
  label: string;
  default: string;
  options: { value: string; label: string }[];
  hint?: string;
}

/** Repeatable group of number/select fields: debts, crypto lots, invoice lines. */
export interface RowsField {
  kind: 'rows';
  id: string;
  label: string;
  /** Singular noun for the add button: "Add a debt". */
  itemLabel: string;
  fields: (NumberField | SelectField | TextField)[];
  /** Starting rows. Each row maps field id -> raw string. */
  default: Record<string, string>[];
  minRows: number;
  maxRows: number;
  hint?: string;
}

/** Free text (invoice names, lot labels). Never used in math. */
export interface TextField {
  kind: 'text';
  id: string;
  label: string;
  default: string;
  maxLength?: number;
  hint?: string;
}

export type FieldDef = NumberField | SelectField | RowsField | TextField;

/** Parsed values passed to compute: numbers for number fields, strings for select/text, arrays for rows. */
export type Parsed = Record<string, number | string | Record<string, number | string>[]>;

export interface SimpleOutput {
  hero: { label: string; value: string; unit?: string };
  stats: { label: string; value: string; sub?: string; highlight?: boolean }[];
  /** Plain-language sentence shown under the hero. */
  summary: string;
  /** Optional table, e.g. a payoff schedule or a comparison. Keep it under ~60 rows. */
  table?: { caption: string; columns: string[]; rows: string[][] };
  /** Short caveats shown under the stats. */
  notes?: string[];
}

/** compute returns an output, or an error tied to a field (cross-field checks). */
export type ComputeResult = SimpleOutput | { error: string; field?: string };

export interface SimpleConfig {
  /** Short noun phrase used in copied text: "Cap rate". */
  title: string;
  fields: FieldDef[];
  compute: (v: Parsed) => ComputeResult;
}
