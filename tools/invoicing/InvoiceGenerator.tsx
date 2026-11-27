'use client';

/**
 * Invoice generator. Everything stays in component state: no storage, no network.
 * Defaults are fixed strings and dates are parsed from text, so the server render
 * and the first client render are identical. Print CSS hides the rest of the page
 * so only the invoice sheet prints (or saves as a PDF).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { FieldError, SelectField, UnitInput } from '@/components/CalculatorFields';
import { fmtMoney, fmtPct, fmtUpTo } from '@/lib/format';
import { checkNumber } from '@/lib/validate';
import {
  INVOICE_TERMS,
  dueDate,
  formatLong,
  invoiceTotals,
  lateFeeClause,
  parseISODate,
  termsSentence,
  type ClauseFeeType,
  type DiscountType,
  type InvoiceTotals,
} from '@/lib/math/invoicing';
import type { NumberField } from '@/tools/types';

interface Line {
  key: number;
  desc: string;
  qty: string;
  rate: string;
}

interface InvoiceState {
  from: string;
  to: string;
  number: string;
  date: string;
  terms: string;
  lines: Line[];
  discountType: DiscountType;
  discount: string;
  taxPct: string;
  feeType: ClauseFeeType;
  feePct: string;
  feeFlat: string;
  notes: string;
}

const DEFAULTS: InvoiceState = {
  from: 'Your Business Name\n123 Main Street\nYour City, ST 00000\nyou@example.com',
  to: 'Client Company\nAttn: Accounts Payable\n456 Market Street\nClient City, ST 00000',
  number: '1001',
  date: '2026-12-01',
  terms: 'net30',
  lines: [
    { key: 1, desc: 'Website design, fixed fee', qty: '1', rate: '1500' },
    { key: 2, desc: 'Content updates (hours)', qty: '4', rate: '75' },
  ],
  discountType: 'pct',
  discount: '0',
  taxPct: '0',
  feeType: 'pct',
  feePct: '1.5',
  feeFlat: '25',
  notes: 'Thank you for your business. Pay by ACH or check to the address above.',
};

const MAX_LINES = 30;

const num = (id: string, label: string, extra: Partial<NumberField> = {}): NumberField => ({
  kind: 'number',
  id,
  label,
  default: '0',
  rule: 'nonneg',
  optionalAs: 0,
  ...extra,
});

const F = {
  qty: num('qty', 'Quantity', { max: 10_000_000 }),
  rate: num('rate', 'Rate', { max: 1_000_000_000 }),
  tax: num('taxPct', 'Tax rate', { max: 100 }),
  discPct: num('discount', 'Discount', { max: 100 }),
  discFlat: num('discount', 'Discount', { max: 1_000_000_000 }),
  feePct: num('feeValue', 'Late fee rate', { max: 100 }),
  feeFlat: num('feeValue', 'Late fee amount', { max: 1_000_000 }),
};

const DATE_ERROR = 'Enter the invoice date as YYYY-MM-DD, like 2026-12-01.';

const CSS = `
.tc-inv-ta{min-height:124px;padding-top:10px;padding-bottom:10px;line-height:1.5;resize:vertical}
.tc-inv-fs{border:0;margin:0;padding:0;min-width:0}
.tc-inv-legend{font-size:1.25rem;font-weight:700;margin-bottom:12px;padding:0}
.tc-inv-line{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
@media (min-width:768px){.tc-inv-line{grid-template-columns:minmax(0,3fr) minmax(0,1.1fr) minmax(0,1.4fr) minmax(0,1.3fr);align-items:start}}
.tc-inv-readout{min-height:52px;display:flex;align-items:center;font-weight:700;font-variant-numeric:tabular-nums}
.tc-inv-totals{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr));margin:0}
@media (min-width:768px){.tc-inv-totals{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tc-inv-sheet{background:#fff;color:#111827;border:1px solid #d1d5db;border-radius:8px;padding:20px;max-width:816px;font-size:15px;line-height:1.5}
@media (min-width:768px){.tc-inv-sheet{padding:40px}}
.tc-inv-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:24px}
.tc-inv-title{font-size:30px;letter-spacing:.04em;text-transform:uppercase;margin:0 0 8px;color:#111827}
.tc-inv-block{white-space:pre-line;margin:0}
.tc-inv-small{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#4b5563;margin:0 0 4px}
.tc-inv-meta{display:grid;grid-template-columns:auto auto;gap:4px 16px;margin:0;align-content:start}
.tc-inv-meta dt{font-weight:700}
.tc-inv-meta dd{margin:0;text-align:right}
.tc-inv-billto{margin-top:24px}
.tc-inv-scroll{overflow-x:auto;margin-top:24px}
.tc-inv-table{width:100%;border-collapse:collapse}
.tc-inv-table th{font-size:12px;text-transform:uppercase;letter-spacing:.06em;text-align:left;border-bottom:2px solid #111827;padding:8px 6px}
.tc-inv-table td{border-bottom:1px solid #d1d5db;padding:8px 6px;vertical-align:top}
.tc-inv-table .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.tc-inv-sum{margin:16px 0 0 auto;max-width:340px;display:grid;grid-template-columns:1fr auto;gap:4px 16px}
.tc-inv-sum dt,.tc-inv-sum dd{margin:0}
.tc-inv-sum dd{text-align:right;font-variant-numeric:tabular-nums}
.tc-inv-sum .tot{font-weight:700;font-size:18px;border-top:2px solid #111827;padding-top:6px}
.tc-inv-foot{margin-top:24px}
.tc-inv-foot p{margin:0}
.tc-inv-sheet tr,.tc-inv-sum,.tc-inv-foot{break-inside:avoid}
@media print{
  @page{margin:0.6in}
  body *{visibility:hidden !important}
  .tc-inv-sheet,.tc-inv-sheet *{visibility:visible !important}
  .tc-inv-sheet{position:absolute;left:0;top:0;width:100%;max-width:none;border:0;border-radius:0;padding:0;font-size:11pt}
}
@supports selector(:has(a)){
  @media print{
    body *:not(:has(.tc-inv-sheet)):not(.tc-inv-sheet):not(.tc-inv-sheet *){display:none !important}
    body *:has(.tc-inv-sheet){margin:0 !important;padding:0 !important;border:0 !important;min-height:0 !important;position:static !important;display:block !important;max-width:none !important;width:auto !important}
    body:has(.tc-inv-sheet){margin:0 !important;padding:0 !important}
    body .tc-inv-sheet{position:static}
  }
}
`;

function TextInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  hint,
  maxLength,
  invalid,
  describedBy,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  hint?: string;
  maxLength?: number;
  invalid?: boolean;
  describedBy?: string;
  inputMode?: 'text' | 'numeric';
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const described = [describedBy, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        inputMode={inputMode}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid || undefined}
        aria-describedby={described}
        className="field"
      />
      {hint ? (
        <p id={hintId} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function TextArea({
  id,
  label,
  value,
  onChange,
  hint,
  maxLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  maxLength: number;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        autoComplete="off"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hintId}
        className="field tc-inv-ta"
      />
      {hint ? (
        <p id={hintId} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default function InvoiceGenerator({ slug }: { slug: string }) {
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${uid}-${k}`;

  const [s, setS] = useState<InvoiceState>(DEFAULTS);
  const [dateTouched, setDateTouched] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [announce, setAnnounce] = useState('');
  const nextKey = useRef(DEFAULTS.lines.length + 1);
  const focusKey = useRef<number | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const mounted = useRef(false);

  const set = <K extends keyof InvoiceState>(k: K, v: InvoiceState[K]) => setS((p) => ({ ...p, [k]: v }));
  const setLine = (key: number, field: 'desc' | 'qty' | 'rate', v: string) =>
    setS((p) => ({ ...p, lines: p.lines.map((l) => (l.key === key ? { ...l, [field]: v } : l)) }));
  const addLine = () => {
    const key = nextKey.current++;
    focusKey.current = key;
    setS((p) => ({ ...p, lines: [...p.lines, { key, desc: '', qty: '1', rate: '' }] }));
  };
  const removeLine = (key: number) => {
    setS((p) => ({ ...p, lines: p.lines.filter((l) => l.key !== key) }));
    requestAnimationFrame(() => addRef.current?.focus());
  };

  useEffect(() => {
    if (focusKey.current === null) return;
    document.getElementById(id(`line-${focusKey.current}-desc`))?.focus();
    focusKey.current = null;
  });

  /* ---------- validate + compute (pure, every render) ---------- */
  const errors: Record<string, string> = {};
  const parse = (key: string, raw: string, f: NumberField) => {
    const r = checkNumber(raw, f);
    if ('error' in r) {
      errors[key] = r.error;
      return Number.NaN;
    }
    return r.value;
  };

  const invDate = parseISODate(s.date);
  if (!invDate) errors.date = DATE_ERROR;
  const term = INVOICE_TERMS.find((t) => t.value === s.terms) ?? INVOICE_TERMS[2];
  const due = invDate ? dueDate(invDate, term.days).due : null;

  const lines = s.lines.map((l) => ({
    ...l,
    q: parse(`line-${l.key}-qty`, l.qty, F.qty),
    r: parse(`line-${l.key}-rate`, l.rate, F.rate),
  }));
  const taxPct = parse('taxPct', s.taxPct, F.tax);
  const discount = parse('discount', s.discount, s.discountType === 'pct' ? F.discPct : F.discFlat);
  const feeValue =
    s.feeType === 'pct' ? parse('feeValue', s.feePct, F.feePct) : s.feeType === 'flat' ? parse('feeValue', s.feeFlat, F.feeFlat) : 0;

  let totals: InvoiceTotals | null = null;
  const numberErrors = Object.keys(errors).some((k) => k !== 'date');
  if (!numberErrors) {
    const out = invoiceTotals({
      lines: lines.map((l) => ({ qty: l.q, rate: l.r })),
      taxPct,
      discountType: s.discountType,
      discount,
    });
    if (out.ok) totals = out.totals;
    else errors[out.field] = out.error;
  }

  const visible = Object.fromEntries(Object.entries(errors).filter(([k]) => k !== 'date' || dateTouched || showAll));
  const visibleCount = Object.keys(visible).length;
  const clause = Number.isNaN(feeValue) ? '' : lateFeeClause(s.feeType, feeValue);
  const terms = termsSentence(term.days, due);

  const announceText = visibleCount
    ? 'Fix the highlighted fields to update the invoice.'
    : totals
      ? `Total due ${fmtMoney(totals.total)}${due ? `, due ${formatLong(due)}` : ''}.`
      : '';

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (!announceText) return;
    const t = window.setTimeout(() => setAnnounce(announceText), 700);
    return () => window.clearTimeout(t);
  }, [announceText]);

  const onPrint = (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.keys(errors).length) {
      setShowAll(true);
      setAnnounce('Fix the highlighted fields before you print.');
      const first = Object.keys(errors)[0];
      const target =
        first === 'date' ? id('date') : first.startsWith('line-') ? id(first) : first === 'lines' ? null : id(first);
      if (target) requestAnimationFrame(() => document.getElementById(target)?.focus());
      return;
    }
    window.print();
  };

  const onReset = () => {
    nextKey.current = DEFAULTS.lines.length + 1;
    setS(DEFAULTS);
    setDateTouched(false);
    setShowAll(false);
    setAnnounce('Invoice reset to the example.');
  };

  const err = (key: string) => visible[key];
  const errId = (key: string) => id(`err-${key}`);

  const shownLines = lines
    .map((l, i) => ({ ...l, amount: totals ? totals.lineAmounts[i] : null }))
    .filter((l) => l.desc.trim() !== '' || (l.amount ?? 0) > 0);

  return (
    <div data-tool={slug}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <noscript>
        <p className="mb-4 rounded border-2 border-accent p-4">
          JavaScript is off, so the invoice below shows the example and can&apos;t be edited. Turn JavaScript on to fill in
          your own details.
        </p>
      </noscript>

      <form
        noValidate
        onSubmit={onPrint}
        aria-labelledby={id('h')}
        className="rounded border-2 border-line bg-surface p-4 md:p-6 print:hidden"
      >
        <h2 id={id('h')} className="sr-only">
          Invoice details
        </h2>

        <fieldset className="tc-inv-fs">
          <legend className="tc-inv-legend">From and bill to</legend>
          <div className="grid gap-5 md:grid-cols-2">
            <TextArea
              id={id('from')}
              label="From (you)"
              value={s.from}
              onChange={(v) => set('from', v)}
              maxLength={500}
              hint="Name, address, email or phone. One item per line."
            />
            <TextArea
              id={id('to')}
              label="Bill to (client)"
              value={s.to}
              onChange={(v) => set('to', v)}
              maxLength={500}
              hint="The client's name and billing address."
            />
          </div>
        </fieldset>

        <fieldset className="tc-inv-fs mt-6">
          <legend className="tc-inv-legend">Invoice number, date and terms</legend>
          <div className="grid gap-5 md:grid-cols-2">
            <TextInput
              id={id('number')}
              label="Invoice number"
              value={s.number}
              onChange={(v) => set('number', v)}
              maxLength={40}
              hint="Use a new number every time, in order, so you and the client can match payments to invoices."
            />
            <div>
              <TextInput
                id={id('date')}
                label="Invoice date"
                value={s.date}
                onChange={(v) => set('date', v)}
                onBlur={() => setDateTouched(true)}
                maxLength={10}
                hint="YYYY-MM-DD, like 2026-12-01."
                invalid={!!err('date')}
                describedBy={err('date') ? errId('date') : undefined}
              />
              <FieldError id={errId('date')} message={err('date')} />
            </div>
            <SelectField
              id={id('terms')}
              label="Payment terms"
              value={s.terms}
              options={INVOICE_TERMS.map((t) => ({ value: t.value, label: t.label }))}
              onChange={(v) => set('terms', v)}
            />
            <div>
              <p className="label">Due date</p>
              <p className="tc-inv-readout">
                {due ? formatLong(due) : 'Check the invoice date'}
              </p>
            </div>
          </div>
        </fieldset>

        <fieldset className="tc-inv-fs mt-6">
          <legend className="tc-inv-legend">Line items</legend>
          <div className="space-y-3">
            {lines.map((l, i) => {
              const qk = `line-${l.key}-qty`;
              const rk = `line-${l.key}-rate`;
              const amount = totals ? totals.lineAmounts[i] : null;
              return (
                <div
                  key={l.key}
                  role="group"
                  aria-labelledby={id(`line-${l.key}-t`)}
                  className="rounded border-2 border-line bg-paper p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="font-bold" id={id(`line-${l.key}-t`)}>
                      Line {i + 1}
                    </p>
                    {lines.length > 1 ? (
                      <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" onClick={() => removeLine(l.key)}>
                        Remove<span className="sr-only"> line {i + 1}</span>
                      </button>
                    ) : null}
                  </div>
                  <div className="tc-inv-line">
                    <TextInput
                      id={id(`line-${l.key}-desc`)}
                      label="Description"
                      value={l.desc}
                      onChange={(v) => setLine(l.key, 'desc', v)}
                      maxLength={200}
                    />
                    <div>
                      <UnitInput
                        id={id(qk)}
                        label="Quantity"
                        value={l.qty}
                        onChange={(v) => setLine(l.key, 'qty', v)}
                        invalid={!!err(qk)}
                        describedBy={err(qk) ? errId(qk) : undefined}
                      />
                      <FieldError id={errId(qk)} message={err(qk)} />
                    </div>
                    <div>
                      <UnitInput
                        id={id(rk)}
                        label="Rate"
                        prefix="$"
                        unitSpoken="dollars"
                        value={l.rate}
                        onChange={(v) => setLine(l.key, 'rate', v)}
                        invalid={!!err(rk)}
                        describedBy={err(rk) ? errId(rk) : undefined}
                      />
                      <FieldError id={errId(rk)} message={err(rk)} />
                    </div>
                    <div>
                      <p className="label">Amount</p>
                      <p className="tc-inv-readout">
                        {amount === null ? '—' : fmtMoney(amount)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {lines.length < MAX_LINES ? (
            <button ref={addRef} type="button" className="btn-secondary mt-3" onClick={addLine}>
              + Add a line
            </button>
          ) : (
            <p className="mt-3 text-sm text-muted">That&apos;s the limit of {MAX_LINES} lines. Split the work across two invoices.</p>
          )}
        </fieldset>

        <fieldset className="tc-inv-fs mt-6">
          <legend className="tc-inv-legend">Discount, tax and late fee</legend>
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField
              id={id('dtype')}
              label="Discount type"
              value={s.discountType}
              options={[
                { value: 'pct', label: 'Percent of subtotal' },
                { value: 'flat', label: 'Dollar amount' },
              ]}
              onChange={(v) => set('discountType', v)}
            />
            <div>
              <UnitInput
                id={id('discount')}
                label="Discount"
                unit={s.discountType === 'pct' ? '%' : undefined}
                unitSpoken={s.discountType === 'pct' ? 'percent' : 'dollars'}
                prefix={s.discountType === 'flat' ? '$' : undefined}
                value={s.discount}
                onChange={(v) => set('discount', v)}
                invalid={!!err('discount')}
                describedBy={err('discount') ? errId('discount') : undefined}
                hint="Comes off before tax. Leave 0 for none."
              />
              <FieldError id={errId('discount')} message={err('discount')} />
            </div>
            <div>
              <UnitInput
                id={id('taxPct')}
                label="Sales tax rate"
                unit="%"
                unitSpoken="percent"
                value={s.taxPct}
                onChange={(v) => set('taxPct', v)}
                invalid={!!err('taxPct')}
                describedBy={err('taxPct') ? errId('taxPct') : undefined}
                hint="Many states don't tax services. Check yours. Leave 0 for none."
              />
              <FieldError id={errId('taxPct')} message={err('taxPct')} />
            </div>
            <SelectField
              id={id('ftype')}
              label="Late fee"
              value={s.feeType}
              options={[
                { value: 'none', label: 'No late fee' },
                { value: 'pct', label: 'Percent per month' },
                { value: 'flat', label: 'Flat fee, one time' },
              ]}
              onChange={(v) => set('feeType', v)}
            />
            {s.feeType !== 'none' ? (
              <div>
                {s.feeType === 'pct' ? (
                  <UnitInput
                    id={id('feeValue')}
                    label="Late fee rate per month"
                    unit="%"
                    unitSpoken="percent per month"
                    value={s.feePct}
                    onChange={(v) => set('feePct', v)}
                    invalid={!!err('feeValue')}
                    describedBy={err('feeValue') ? errId('feeValue') : undefined}
                    hint="State caps vary. Use the rate your contract sets."
                  />
                ) : (
                  <UnitInput
                    id={id('feeValue')}
                    label="Late fee amount"
                    prefix="$"
                    unitSpoken="dollars"
                    value={s.feeFlat}
                    onChange={(v) => set('feeFlat', v)}
                    invalid={!!err('feeValue')}
                    describedBy={err('feeValue') ? errId('feeValue') : undefined}
                    hint="State caps vary. Use the fee your contract sets."
                  />
                )}
                <FieldError id={errId('feeValue')} message={err('feeValue')} />
              </div>
            ) : null}
          </div>
          <p className="mt-3 text-sm text-muted">
            <span className="font-bold">Terms printed on the invoice:</span> {terms} {clause}
          </p>
        </fieldset>

        <div className="mt-6">
          <TextArea
            id={id('notes')}
            label="Notes"
            value={s.notes}
            onChange={(v) => set('notes', v)}
            maxLength={600}
            hint="How to pay, a project reference, a thank-you. Optional."
          />
        </div>

        <dl className="tc-inv-totals mt-6">
          {[
            ['Subtotal', totals ? fmtMoney(totals.subtotal) : '—'],
            ['Discount', totals ? fmtMoney(totals.discount) : '—'],
            ['Tax', totals ? fmtMoney(totals.tax) : '—'],
            ['Total due', totals ? fmtMoney(totals.total) : '—'],
          ].map(([label, value], i) => (
            <div key={label} className={`rounded border-2 bg-paper p-3 ${i === 3 ? 'border-accent' : 'border-line'}`}>
              <dt className="text-sm font-bold text-muted">{label}</dt>
              <dd className="num mt-1 break-words text-2xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        {visibleCount ? <p className="mt-3 font-bold text-danger">Fix the highlighted fields to update the invoice.</p> : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" className="btn-primary">
            Print or save as PDF
          </button>
          <button type="button" className="btn-secondary" onClick={onReset}>
            Reset to the example
          </button>
        </div>
        <p className="mt-3 text-sm text-muted">
          To save a PDF, pick &ldquo;Save as PDF&rdquo; as the printer. Nothing you type is saved or sent anywhere, so
          reloading the page clears it. Print or save before you leave.
        </p>
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announce}
        </div>
      </form>

      <section aria-labelledby={id('ph')} className="mt-6">
        <h2 id={id('ph')} className="text-xl print:hidden">
          Invoice preview
        </h2>
        <div className="tc-inv-sheet mt-3">
          <div className="tc-inv-head">
            <div>
              <h3 className="tc-inv-title">Invoice</h3>
              <p className="tc-inv-block">{s.from.trim() || 'Your name and address'}</p>
            </div>
            <dl className="tc-inv-meta">
              <dt>Invoice #</dt>
              <dd>{s.number.trim() || '—'}</dd>
              <dt>Invoice date</dt>
              <dd>{invDate ? formatLong(invDate) : '—'}</dd>
              <dt>Terms</dt>
              <dd>{term.label}</dd>
              <dt>Due date</dt>
              <dd>{due ? formatLong(due) : '—'}</dd>
            </dl>
          </div>

          <div className="tc-inv-billto">
            <p className="tc-inv-small">Bill to</p>
            <p className="tc-inv-block">{s.to.trim() || 'Client name and address'}</p>
          </div>

          <div className="tc-inv-scroll">
            <table className="tc-inv-table">
              <caption className="sr-only">Line items</caption>
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col" className="r">
                    Qty
                  </th>
                  <th scope="col" className="r">
                    Rate
                  </th>
                  <th scope="col" className="r">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {shownLines.length ? (
                  shownLines.map((l) => (
                    <tr key={l.key}>
                      <td>{l.desc.trim() || '—'}</td>
                      <td className="r">{Number.isNaN(l.q) ? '—' : fmtUpTo(l.q, 2)}</td>
                      <td className="r">{Number.isNaN(l.r) ? '—' : fmtMoney(l.r)}</td>
                      <td className="r">{l.amount === null ? '—' : fmtMoney(l.amount)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>No line items yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <dl className="tc-inv-sum">
            <dt>Subtotal</dt>
            <dd>{totals ? fmtMoney(totals.subtotal) : '—'}</dd>
            {totals && totals.discount > 0 ? (
              <>
                <dt>Discount{s.discountType === 'pct' ? ` (${fmtPct(discount)})` : ''}</dt>
                <dd>&minus;{fmtMoney(totals.discount)}</dd>
              </>
            ) : null}
            {totals && taxPct > 0 ? (
              <>
                <dt>Sales tax ({fmtPct(taxPct, 3)})</dt>
                <dd>{fmtMoney(totals.tax)}</dd>
              </>
            ) : null}
            <dt className="tot">Total due</dt>
            <dd className="tot">{totals ? fmtMoney(totals.total) : '—'}</dd>
          </dl>

          <div className="tc-inv-foot">
            <p className="tc-inv-small">Payment terms</p>
            <p>
              {terms} {clause}
            </p>
          </div>
          {s.notes.trim() ? (
            <div className="tc-inv-foot">
              <p className="tc-inv-small">Notes</p>
              <p className="tc-inv-block">{s.notes.trim()}</p>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
