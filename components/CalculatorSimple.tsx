'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { parseNumber } from '@/lib/concrete';
import { SITE } from '@/lib/site';
import { FieldError, SelectField, UnitInput } from './CalculatorFields';
import { SIMPLE_TOOLS, type FieldDef, type Rule, type SimpleOutput } from './simpleTools';

type Values = Record<string, string>;
type Outcome = { ok: true; out: SimpleOutput } | { ok: false; errors: Record<string, string> };

function checkRule(raw: string, label: string, rule: Rule): string | null {
  const v = parseNumber(raw);
  const name = label.toLowerCase();
  if (Number.isNaN(v)) return `Enter ${name} as a number.`;
  if (v < 0) return `${label} can't be negative.`;
  if ((rule === 'positive' || rule === 'int-positive') && v <= 0) return `Enter ${name} greater than 0.`;
  if ((rule === 'int-positive' || rule === 'int-nonneg') && !Number.isInteger(v)) return `Enter ${name} as a whole number.`;
  return null;
}

function run(fields: FieldDef[], values: Values, compute: (v: Record<string, number | string>) => SimpleOutput): Outcome {
  const errors: Record<string, string> = {};
  const parsed: Record<string, number | string> = {};
  for (const f of fields) {
    if (f.kind === 'select') {
      parsed[f.id] = values[f.id];
      continue;
    }
    const e = checkRule(values[f.id] ?? '', f.label, f.rule);
    if (e) errors[f.id] = e;
    else parsed[f.id] = parseNumber(values[f.id]);
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, out: compute(parsed) };
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CalculatorSimple({ toolId }: { toolId: string }) {
  const config = SIMPLE_TOOLS[toolId];
  if (!config) throw new Error(`No calculator config for ${toolId}`);
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${uid}-${k}`;

  const initial = useMemo<Values>(() => Object.fromEntries(config.fields.map((f) => [f.id, f.default])), [config]);
  const [values, setValues] = useState<Values>(initial);
  const [committed, setCommitted] = useState<Values>(initial);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = useState(false);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (values === committed) return;
    const t = window.setTimeout(() => setCommitted(values), 150);
    return () => window.clearTimeout(t);
  }, [values, committed]);

  const outcome = useMemo(() => run(config.fields, committed, config.compute), [config, committed]);
  const visible = outcome.ok
    ? {}
    : Object.fromEntries(Object.entries(outcome.errors).filter(([k]) => showAll || touched.has(k)));
  const announce = Object.values(visible).join(' ');

  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));
  const touch = (k: string) => () => setTouched((s) => (s.has(k) ? s : new Set(s).add(k)));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCommitted(values);
    setShowAll(true);
    requestAnimationFrame(() => resultsRef.current?.focus());
  };
  const onReset = () => {
    setValues(initial);
    setCommitted(initial);
    setTouched(new Set());
    setShowAll(false);
  };
  const onCopy = async () => {
    if (!outcome.ok) return;
    const o = outcome.out;
    const inputs = config.fields
      .map((f) => {
        const val = committed[f.id];
        if (f.kind === 'select') return `${f.label}: ${f.options.find((x) => x.value === val)?.label ?? val}`;
        return `${f.label}: ${f.prefix ?? ''}${val}${f.unit ? ` ${f.unit}` : ''}`;
      })
      .join('\n');
    const text = [
      `${SITE.name} estimate: ${config.title}`,
      inputs,
      `${o.hero.label}: ${o.hero.value} ${o.hero.unit}`,
      ...o.stats.map((s) => `${s.label}: ${s.value}${s.sub ? ` (${s.sub})` : ''}`),
      `${SITE.url}/${toolId}`,
      'Estimate only. Verify with your supplier.',
    ].join('\n');
    const ok = await copy(text);
    setCopied(ok ? 'ok' : 'fail');
    window.setTimeout(() => setCopied('idle'), 2500);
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
        <div className="grid gap-5 md:grid-cols-2">
          {config.fields.map((f) =>
            f.kind === 'select' ? (
              <SelectField
                key={f.id}
                id={id(f.id)}
                label={f.label}
                value={values[f.id]}
                options={f.options}
                onChange={(v) => set(f.id, v)}
                hint={f.hint}
              />
            ) : (
              <div key={f.id}>
                <UnitInput
                  id={id(f.id)}
                  label={f.label}
                  unit={f.unit}
                  unitSpoken={f.unitSpoken}
                  prefix={f.prefix}
                  value={values[f.id]}
                  onChange={(v) => set(f.id, v)}
                  onBlur={touch(f.id)}
                  invalid={!!visible[f.id]}
                  describedBy={visible[f.id] ? id(`err-${f.id}`) : undefined}
                  hint={f.hint}
                />
                <FieldError id={id(`err-${f.id}`)} message={visible[f.id]} />
              </div>
            ),
          )}
        </div>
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
          <p className="num font-bold leading-none text-accent" style={{ fontSize: '48px' }}>
            {o ? o.hero.value : '—'}
            {o ? <span className="ml-2 text-2xl text-ink">{o.hero.unit}</span> : null}
          </p>
          <p className="mt-3 min-h-[4.8em] font-bold md:min-h-[3.2em]">
            {!ready
              ? "Example shown with the default sizes. If the numbers don't change when you type, use the formula below."
              : o
                ? o.summary
                : 'Fill in the highlighted fields to see your numbers.'}
          </p>
        </div>
        {o ? (
          <dl className="mt-4 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-3">
            {o.stats.map((s) => (
              <div key={s.label} className="rounded border-2 border-line bg-paper p-3">
                <dt className="text-sm font-bold text-muted">{s.label}</dt>
                <dd className="mt-1">
                  <span className="num block text-2xl font-bold">{s.value}</span>
                  {s.sub ? <span className="mt-0.5 block text-sm text-muted">{s.sub}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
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
