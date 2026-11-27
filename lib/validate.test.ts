import { describe, expect, it } from 'vitest';
import { checkNumber, defaultValues, rowKey, runConfig, validateFields } from './validate';
import type { FieldDef, NumberField, SimpleConfig } from '../tools/types';

const num = (o: Partial<NumberField> = {}): NumberField => ({
  kind: 'number',
  id: 'x',
  label: 'Price',
  default: '10',
  rule: 'positive',
  ...o,
});

describe('checkNumber', () => {
  it('normal', () => expect(checkNumber('1,250.5', num())).toEqual({ value: 1250.5 }));
  it('boundary: zero is rejected for positive, allowed for nonneg', () => {
    expect(checkNumber('0', num())).toHaveProperty('error');
    expect(checkNumber('0', num({ rule: 'nonneg' }))).toEqual({ value: 0 });
  });
  it('boundary: min and max are inclusive', () => {
    expect(checkNumber('5', num({ min: 5, max: 10 }))).toEqual({ value: 5 });
    expect(checkNumber('10', num({ min: 5, max: 10 }))).toEqual({ value: 10 });
    expect(checkNumber('10.01', num({ min: 5, max: 10 }))).toHaveProperty('error');
  });
  it('invalid: blank, text, negative, fraction for integer', () => {
    expect(checkNumber('', num())).toHaveProperty('error');
    expect(checkNumber('abc', num())).toHaveProperty('error');
    expect(checkNumber('-3', num())).toHaveProperty('error');
    expect(checkNumber('2.5', num({ rule: 'int-positive' }))).toHaveProperty('error');
  });
  it("'any' allows negatives; optionalAs fills blanks", () => {
    expect(checkNumber('-3', num({ rule: 'any' }))).toEqual({ value: -3 });
    expect(checkNumber('', num({ optionalAs: 0, rule: 'nonneg' }))).toEqual({ value: 0 });
  });
});

const fields: FieldDef[] = [
  num({ id: 'rate', label: 'Rate', rule: 'nonneg', default: '5' }),
  { kind: 'select', id: 'mode', label: 'Mode', default: 'a', options: [{ value: 'a', label: 'A' }] },
  {
    kind: 'rows',
    id: 'debts',
    label: 'Debts',
    itemLabel: 'Debt',
    minRows: 1,
    maxRows: 3,
    default: [{ name: 'Card', bal: '1000' }],
    fields: [
      { kind: 'text', id: 'name', label: 'Name', default: '' },
      num({ id: 'bal', label: 'Balance', default: '0' }),
    ],
  },
];

describe('validateFields', () => {
  it('normal: parses numbers, selects and rows', () => {
    const r = validateFields(fields, defaultValues(fields));
    expect(r).toEqual({ ok: true, values: { rate: 5, mode: 'a', debts: [{ name: 'Card', bal: 1000 }] } });
  });
  it('invalid: bad select and bad row cell are keyed', () => {
    const r = validateFields(fields, { rate: '5', mode: 'zzz', debts: [{ name: 'x', bal: '-1' }] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.mode).toBeDefined();
      expect(r.errors[rowKey('debts', 0, 'bal')]).toBeDefined();
    }
  });
  it('boundary: row count limits', () => {
    expect(validateFields(fields, { rate: '5', mode: 'a', debts: [] }).ok).toBe(false);
    const four = Array.from({ length: 4 }, () => ({ name: '', bal: '1' }));
    expect(validateFields(fields, { rate: '5', mode: 'a', debts: four }).ok).toBe(false);
  });
});

describe('runConfig', () => {
  const cfg: SimpleConfig = {
    title: 'Test',
    fields: [num({ id: 'a', label: 'A' })],
    compute: (v) =>
      Number(v.a) > 100
        ? { error: 'Too big.', field: 'a' }
        : { hero: { label: 'A', value: String(v.a) }, stats: [], summary: '' },
  };
  it('returns output, field errors, and compute errors', () => {
    expect(runConfig(cfg).ok).toBe(true);
    expect(runConfig(cfg, { a: '' }).ok).toBe(false);
    const big = runConfig(cfg, { a: '101' });
    expect(big.ok).toBe(false);
    if (!big.ok) expect(big.errors.a).toBe('Too big.');
  });
});
