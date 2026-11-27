/**
 * Field validation for the generic calculator. Pure, tested, shared by every
 * config-driven tool. Turns raw input strings into parsed values or field errors.
 */
import { parseNumber } from './concrete';
import type { FieldDef, NumberField, Parsed, SelectField, TextField } from '../tools/types';

export type RawRow = Record<string, string>;
export type RawValues = Record<string, string | RawRow[]>;
export type FieldErrors = Record<string, string>;
export type Validated = { ok: true; values: Parsed } | { ok: false; errors: FieldErrors };

/** Error key for a field inside a repeatable row. */
export const rowKey = (fieldId: string, row: number, subId: string) => `${fieldId}.${row}.${subId}`;

export function checkNumber(raw: string, f: NumberField): { value: number } | { error: string } {
  const name = f.label.toLowerCase();
  if (raw.trim() === '' && f.optionalAs !== undefined) return { value: f.optionalAs };
  if (raw.trim() === '') return { error: `Enter ${name}.` };
  const v = parseNumber(raw);
  if (Number.isNaN(v)) return { error: `Enter ${name} as a number.` };
  if (f.rule !== 'any' && v < 0) return { error: `${f.label} can't be negative.` };
  if ((f.rule === 'positive' || f.rule === 'int-positive') && v <= 0) return { error: `Enter ${name} greater than 0.` };
  if ((f.rule === 'int-positive' || f.rule === 'int-nonneg') && !Number.isInteger(v)) {
    return { error: `Enter ${name} as a whole number.` };
  }
  if (f.min !== undefined && v < f.min) return { error: `${f.label} must be at least ${f.min}.` };
  if (f.max !== undefined && v > f.max) return { error: `${f.label} can't be more than ${f.max}.` };
  return { value: v };
}

function checkSelect(raw: string, f: SelectField): { value: string } | { error: string } {
  if (!f.options.some((o) => o.value === raw)) return { error: `Pick a ${f.label.toLowerCase()}.` };
  return { value: raw };
}

function checkText(raw: string, f: TextField): { value: string } | { error: string } {
  const max = f.maxLength ?? 200;
  if (raw.length > max) return { error: `${f.label} can be ${max} characters at most.` };
  return { value: raw };
}

type Leaf = NumberField | SelectField | TextField;

function checkLeaf(raw: string, f: Leaf): { value: number | string } | { error: string } {
  if (f.kind === 'number') return checkNumber(raw, f);
  if (f.kind === 'select') return checkSelect(raw, f);
  return checkText(raw, f);
}

export function validateFields(fields: FieldDef[], raw: RawValues): Validated {
  const errors: FieldErrors = {};
  const values: Parsed = {};

  for (const f of fields) {
    if (f.kind === 'rows') {
      const rows = Array.isArray(raw[f.id]) ? (raw[f.id] as RawRow[]) : [];
      if (rows.length < f.minRows) errors[f.id] = `Add at least ${f.minRows} ${f.itemLabel.toLowerCase()}${f.minRows === 1 ? '' : 's'}.`;
      if (rows.length > f.maxRows) errors[f.id] = `Use ${f.maxRows} ${f.itemLabel.toLowerCase()}s or fewer.`;
      const parsedRows: Record<string, number | string>[] = [];
      rows.forEach((row, i) => {
        const out: Record<string, number | string> = {};
        for (const sub of f.fields) {
          const r = checkLeaf(row[sub.id] ?? '', sub);
          if ('error' in r) errors[rowKey(f.id, i, sub.id)] = r.error;
          else out[sub.id] = r.value;
        }
        parsedRows.push(out);
      });
      values[f.id] = parsedRows;
      continue;
    }
    const r = checkLeaf(typeof raw[f.id] === 'string' ? (raw[f.id] as string) : '', f);
    if ('error' in r) errors[f.id] = r.error;
    else values[f.id] = r.value;
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, values };
}

/** Starting raw values from a config's defaults. */
export function defaultValues(fields: FieldDef[]): RawValues {
  const out: RawValues = {};
  for (const f of fields) out[f.id] = f.kind === 'rows' ? f.default.map((r) => ({ ...r })) : f.default;
  return out;
}

/** Validate + compute in one call. What tests use for normal / boundary / invalid cases. */
export function runConfig(
  config: { fields: FieldDef[]; compute: (v: Parsed) => unknown },
  overrides: RawValues = {},
): { ok: true; output: unknown } | { ok: false; errors: FieldErrors } {
  const raw = { ...defaultValues(config.fields), ...overrides };
  const v = validateFields(config.fields, raw);
  if (!v.ok) return v;
  const output = config.compute(v.values);
  if (output && typeof output === 'object' && 'error' in output) {
    const e = output as { error: string; field?: string };
    return { ok: false, errors: { [e.field ?? '_form']: e.error } };
  }
  return { ok: true, output };
}
