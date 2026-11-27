'use client';

import type { ReactNode } from 'react';

/** Error text under a field or group. Not live on its own; the form has one shared live region. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 font-bold text-danger">
      {message}
    </p>
  );
}

interface UnitInputProps {
  id: string;
  /** Visible label above the input. Omit in pair mode and use `pairLabel`. */
  label?: ReactNode;
  /** Pair mode: the unit is the visible label inside the field, this text is read before it. */
  pairLabel?: string;
  unit?: string;
  /** Spoken unit appended to the accessible name, e.g. "inches". */
  unitSpoken?: string;
  prefix?: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
  hint?: string;
}

export function UnitInput({
  id,
  label,
  pairLabel,
  unit,
  unitSpoken,
  prefix,
  value,
  onChange,
  onBlur,
  invalid,
  describedBy,
  hint,
}: UnitInputProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const described = [describedBy, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      {label ? (
        <label htmlFor={id} className="label">
          {label}
          {unitSpoken ? <span className="sr-only">, in {unitSpoken}</span> : null}
        </label>
      ) : null}
      <div className="relative">
        {prefix ? (
          <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-bold text-muted">
            {prefix}
          </span>
        ) : null}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={invalid || undefined}
          aria-describedby={described}
          className={`field num ${prefix ? 'pl-7' : ''} ${unit ? 'pr-12' : ''}`}
        />
        {unit && pairLabel ? (
          <label
            htmlFor={id}
            className="absolute right-0 top-0 flex h-full items-center pl-1 pr-3 font-bold text-muted"
          >
            <span className="sr-only">
              {pairLabel}, {unitSpoken ?? unit}
            </span>
            <span aria-hidden="true">{unit}</span>
          </label>
        ) : unit ? (
          <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-bold text-muted">
            {unit}
          </span>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  hint?: string;
}

export function SelectField<T extends string>({ id, label, value, options, onChange, hint }: SelectFieldProps<T>) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        aria-describedby={hintId}
        className="field"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint ? (
        <p id={hintId} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Feet + inches pair inside a fieldset. Legend is the visible name; ft/in are the labels. */
export function FeetInchesPair({
  idBase,
  legend,
  ft,
  inch,
  onFt,
  onIn,
  onBlur,
  error,
}: {
  idBase: string;
  legend: string;
  ft: string;
  inch: string;
  onFt: (v: string) => void;
  onIn: (v: string) => void;
  onBlur: () => void;
  error?: string;
}) {
  const errId = `${idBase}-err`;
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="grid grid-cols-2 gap-3">
        <UnitInput
          id={`${idBase}-ft`}
          pairLabel={legend}
          unit="ft"
          unitSpoken="feet"
          value={ft}
          onChange={onFt}
          onBlur={onBlur}
          invalid={!!error}
          describedBy={error ? errId : undefined}
        />
        <UnitInput
          id={`${idBase}-in`}
          pairLabel={legend}
          unit="in"
          unitSpoken="inches"
          value={inch}
          onChange={onIn}
          onBlur={onBlur}
          invalid={!!error}
          describedBy={error ? errId : undefined}
        />
      </div>
      <FieldError id={errId} message={error} />
    </fieldset>
  );
}
