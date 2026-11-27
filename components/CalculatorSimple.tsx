'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { SITE } from '@/lib/site-config';
import { defaultValues, rowKey, validateFields, type FieldErrors, type RawRow, type RawValues } from '@/lib/validate';
import type { FieldDef, NumberField, RowsField, SelectField as SelectDef, SimpleConfig, SimpleOutput, TextField } from '@/tools/types';
import { FieldError, SelectField, UnitInput } from './CalculatorFields';

type Outcome = { ok: true; out: SimpleOutput } | { ok: false; errors: FieldErrors };

function run(config: SimpleConfig, raw: RawValues): Outcome {
  const v = validateFields(config.fields, raw);
  if (!v.ok) return v;
  try {
    const out = config.compute(v.values);
    if ('error' in out) return { ok: false, errors: { [out.field ?? '_form']: out.error } };
    return { ok: true, out };
  } catch {
    return { ok: false, errors: { _form: 'Those numbers don’t work together. Check the inputs.' } };
  }
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function TextInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="field"
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function CalculatorSimple({ slug, config }: { slug: string; config: SimpleConfig }) {
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${uid}-${k}`.replace(/\./g, '-');

  const initial = useMemo(() => defaultValues(config.fields), [config]);
  const [values, setValues] = useState<RawValues>(initial);
  const [committed, setCommitted] = useState<RawValues>(initial);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = useState(false);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const resultsRef = useRef<HTMLElement>(null);
  // Stable keys for repeatable rows.
  const rowIds = useRef<Record<string, number[]>>({});
  const nextRowId = useRef(1000);

  for (const f of config.fields) {
    if (f.kind !== 'rows') continue;
    const len = (values[f.id] as RawRow[]).length;
    const ids = (rowIds.current[f.id] ??= Array.from({ length: len }, (_, i) => i));
    while (ids.length < len) ids.push(nextRowId.current++);
    if (ids.length > len) ids.length = len;
  }

  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (values === committed) return;
    const t = window.setTimeout(() => setCommitted(values), 150);
    return () => window.clearTimeout(t);
  }, [values, committed]);

  const outcome = useMemo(() => run(config, committed), [config, committed]);
  const visible: FieldErrors = outcome.ok
    ? {}
    : Object.fromEntries(
        Object.entries(outcome.errors).filter(([k]) => k === '_form' || showAll || touched.has(k) || touched.has(k.split('.')[0])),
      );
  const announce = Object.values(visible).join(' ');

  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));
  const setCell = (fieldId: string, row: number, sub: string, v: string) =>
    setValues((s) => {
      const rows = (s[fieldId] as RawRow[]).map((r, i) => (i === row ? { ...r, [sub]: v } : r));
      return { ...s, [fieldId]: rows };
    });
  const addRow = (f: RowsField) =>
    setValues((s) => {
      const rows = s[f.id] as RawRow[];
      const blank: RawRow = Object.fromEntries(f.fields.map((x) => [x.id, x.kind === 'select' ? x.default : '']));
      return { ...s, [f.id]: [...rows, blank] };
    });
  const removeRow = (f: RowsField, row: number) => {
    rowIds.current[f.id]?.splice(row, 1);
    setValues((s) => ({ ...s, [f.id]: (s[f.id] as RawRow[]).filter((_, i) => i !== row) }));
  };
  const touch = (k: string) => () => setTouched((s) => (s.has(k) ? s : new Set(s).add(k)));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCommitted(values);
    setShowAll(true);
    requestAnimationFrame(() => resultsRef.current?.focus());
  };
  const onReset = () => {
    rowIds.current = {};
    setValues(initial);
    setCommitted(initial);
    setTouched(new Set());
    setShowAll(false);
  };

  const describeInputs = () =>
    config.fields
      .map((f) => {
        const val = committed[f.id];
        if (f.kind === 'rows') {
          const rows = val as RawRow[];
          return `${f.label}:\n${rows
            .map((r, i) => `  ${i + 1}. ${f.fields.map((x) => `${x.label} ${x.kind === 'number' ? (x.prefix ?? '') : ''}${r[x.id] ?? ''}${x.kind === 'number' && x.unit ? ` ${x.unit}` : ''}`).join(', ')}`)
            .join('\n')}`;
        }
        if (f.kind === 'select') return `${f.label}: ${f.options.find((x) => x.value === val)?.label ?? val}`;
        if (f.kind === 'text') return `${f.label}: ${val}`;
        return `${f.label}: ${f.prefix ?? ''}${val}${f.unit ? ` ${f.unit}` : ''}`;
      })
      .join('\n');

  const onCopy = async () => {
    if (!outcome.ok) return;
    const o = outcome.out;
    const text = [
      `${SITE.name} estimate: ${config.title}`,
      describeInputs(),
      `${o.hero.label}: ${o.hero.value}${o.hero.unit ? ` ${o.hero.unit}` : ''}`,
      ...o.stats.map((s) => `${s.label}: ${s.value}${s.sub ? ` (${s.sub})` : ''}`),
      `${SITE.url}/${slug}`,
      'Estimate only. Not financial, tax, legal or engineering advice.',
    ].join('\n');
    const ok = await copy(text);
    setCopied(ok ? 'ok' : 'fail');
    window.setTimeout(() => setCopied('idle'), 2500);
  };

  const renderLeaf = (f: NumberField | SelectDef | TextField, key: string, value: string, onChange: (v: string) => void) => {
    const err = visible[key];
    const errId = id(`err-${key}`);
    if (f.kind === 'select') {
      return <SelectField key={key} id={id(key)} label={f.label} value={value} options={f.options} onChange={onChange} hint={f.hint} />;
    }
    if (f.kind === 'text') {
      return <TextInput key={key} id={id(key)} label={f.label} value={value} onChange={onChange} onBlur={touch(key)} hint={f.hint} />;
    }
    return (
      <div key={key}>
        <UnitInput
          id={id(key)}
          label={f.label}
          unit={f.unit}
          unitSpoken={f.unitSpoken}
          prefix={f.prefix}
          value={value}
          onChange={onChange}
          onBlur={touch(key)}
          invalid={!!err}
          describedBy={err ? errId : undefined}
          hint={f.hint}
        />
        <FieldError id={errId} message={err} />
      </div>
    );
  };

  const renderField = (f: FieldDef) => {
    if (f.kind !== 'rows') {
      return renderLeaf(f, f.id, values[f.id] as string, (v) => set(f.id, v));
    }
    const rows = values[f.id] as RawRow[];
    const ids = rowIds.current[f.id] ?? [];
    return (
      <fieldset key={f.id} className="md:col-span-2">
        <legend className="label">{f.label}</legend>
        {f.hint ? <p className="mb-2 text-sm text-muted">{f.hint}</p> : null}
        <div className="space-y-3">
          {rows.map((row, i) => (
            <div key={ids[i] ?? i} className="rounded border-2 border-line bg-paper p-3" role="group" aria-label={`${f.itemLabel} ${i + 1}`}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="font-bold">
                  {f.itemLabel} {i + 1}
                </p>
                {rows.length > f.minRows ? (
                  <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" onClick={() => removeRow(f, i)}>
                    Remove<span className="sr-only"> {f.itemLabel.toLowerCase()} {i + 1}</span>
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {f.fields.map((sub) => renderLeaf(sub, rowKey(f.id, i, sub.id), row[sub.id] ?? '', (v) => setCell(f.id, i, sub.id, v)))}
              </div>
            </div>
          ))}
        </div>
        {rows.length < f.maxRows ? (
          <button type="button" className="btn-secondary mt-3" onClick={() => addRow(f)}>
            + Add {f.itemLabel.toLowerCase()}
          </button>
        ) : null}
        <FieldError id={id(`err-${f.id}`)} message={visible[f.id]} />
      </fieldset>
    );
  };

  const o = outcome.ok ? outcome.out : null;

  return (
    <div>
      <noscript>
        <p className="mb-4 rounded border-2 border-accent p-4">
          JavaScript is off, so the numbers below show the default example and won&apos;t update. The formula is in the
          section under the calculator.
        </p>
      </noscript>
      <form
        noValidate
        onSubmit={onSubmit}
        aria-labelledby={id('h')}
        className="rounded border-2 border-line bg-surface p-4 md:p-6 print:border-0 print:p-0"
      >
        <h2 id={id('h')} className="sr-only">
          Calculator inputs
        </h2>
        <div className="grid gap-5 md:grid-cols-2">{config.fields.map(renderField)}</div>
        <div className="mt-6 print:hidden">
          <button type="submit" className="btn-primary w-full md:w-auto">
            Calculate
          </button>
        </div>
        <div className="sr-only" aria-live="polite" role="status">
          {announce}
        </div>
      </form>

      <section
        id="results"
        ref={resultsRef}
        tabIndex={-1}
        aria-labelledby={id('rh')}
        className="mt-6 scroll-mt-4 rounded border-2 border-ink p-4 outline-none md:p-6"
      >
        <h2 id={id('rh')} className="text-xl">
          Your numbers
        </h2>
        <div aria-live="polite" aria-atomic="true">
          <p className="mt-3 text-sm font-bold text-muted">{o ? o.hero.label : 'Result'}</p>
          <p className="num break-words font-bold leading-none text-accent" style={{ fontSize: '48px' }}>
            {o ? o.hero.value : '—'}
            {o && o.hero.unit ? <span className="ml-2 text-2xl text-ink">{o.hero.unit}</span> : null}
          </p>
          <p className="mt-3 min-h-[4.8em] font-bold md:min-h-[3.2em]">
            {visible._form ? (
              <span className="text-danger">{visible._form}</span>
            ) : !ready ? (
              "Example shown with the default inputs. If the numbers don't change when you type, use the formula below."
            ) : o ? (
              o.summary
            ) : (
              'Fill in the highlighted fields to see your numbers.'
            )}
          </p>
        </div>
        {o && o.stats.length ? (
          <dl className="mt-4 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-3">
            {o.stats.map((s) => (
              <div key={s.label} className={`rounded border-2 bg-paper p-3 ${s.highlight ? 'border-accent' : 'border-line'}`}>
                <dt className="text-sm font-bold text-muted">{s.label}</dt>
                <dd className="mt-1">
                  <span className="num block break-words text-2xl font-bold">{s.value}</span>
                  {s.sub ? <span className="mt-0.5 block text-sm text-muted">{s.sub}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {o?.notes?.length ? (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">
            {o.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}
        {o?.table ? (
          <details className="mt-4">
            <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-bold text-accent underline">
              Show the {o.table.caption.toLowerCase()} ({o.table.rows.length} rows)
            </summary>
            <div className="mt-3 overflow-x-auto rounded border-2 border-line">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">{o.table.caption}</caption>
                <thead className="bg-surface">
                  <tr>
                    {o.table.columns.map((c) => (
                      <th key={c} scope="col" className="border-b-2 border-line px-3 py-2 font-bold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {o.table.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((cell, j) => (
                        <td key={j} className="num border-b border-line px-3 py-1.5">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-3 print:hidden">
          <button type="button" className="btn-primary" onClick={onCopy} disabled={!o}>
            {copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy results'}
          </button>
          <button type="button" className="btn-secondary" onClick={onReset}>
            Reset
          </button>
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            Print
          </button>
          <span className="sr-only" role="status" aria-live="polite">
            {copied === 'ok' ? 'Results copied to clipboard.' : copied === 'fail' ? 'Copy failed.' : ''}
          </span>
        </div>
      </section>
    </div>
  );
}
