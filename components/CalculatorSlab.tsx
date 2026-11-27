'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  calculateSlab,
  parseNumber,
  type BagSize,
  type FieldErrors,
  type FieldKey,
  type RebarSpacing,
  type Shape,
  type SlabInput,
} from '@/lib/concrete';
import { FeetInchesPair, FieldError, SelectField, UnitInput } from './CalculatorFields';
import { ResultsPanel } from './ResultsPanel';
import { StickyResultBar } from './StickyResultBar';

export interface SlabForm {
  shape: Shape;
  lengthFt: string;
  lengthIn: string;
  widthFt: string;
  widthIn: string;
  diameterFt: string;
  diameterIn: string;
  footingLengthFt: string;
  trenchWidthIn: string;
  depthIn: string;
  thickness: string;
  waste: '0' | '5' | '10' | '15';
  bagSize: '80' | '60' | '50';
  readyMixPrice: string;
  bagPrice: string;
  rebar: '0' | '12' | '18' | '24';
  footingBars: '0' | '1' | '2' | '3';
}

export const SLAB_DEFAULTS: SlabForm = {
  shape: 'rectangle',
  lengthFt: '10',
  lengthIn: '',
  widthFt: '10',
  widthIn: '',
  diameterFt: '10',
  diameterIn: '',
  footingLengthFt: '20',
  trenchWidthIn: '12',
  depthIn: '12',
  thickness: '4',
  waste: '5',
  bagSize: '80',
  readyMixPrice: '165',
  bagPrice: '6.50',
  rebar: '18',
  footingBars: '2',
};

const THICKNESS_PRESETS = [
  { value: '4', label: 'Patio' },
  { value: '5', label: 'Light driveway' },
  { value: '6', label: 'Heavy driveway' },
  { value: '8', label: 'Commercial' },
] as const;

export function toSlabInput(f: SlabForm): SlabInput {
  return {
    shape: f.shape,
    lengthFt: parseNumber(f.lengthFt, 0),
    lengthIn: parseNumber(f.lengthIn, 0),
    widthFt: parseNumber(f.widthFt, 0),
    widthIn: parseNumber(f.widthIn, 0),
    diameterFt: parseNumber(f.diameterFt, 0),
    diameterIn: parseNumber(f.diameterIn, 0),
    footingLengthFt: parseNumber(f.footingLengthFt),
    trenchWidthIn: parseNumber(f.trenchWidthIn),
    depthIn: parseNumber(f.depthIn),
    thicknessIn: parseNumber(f.thickness),
    wastePct: Number(f.waste),
    bagSize: Number(f.bagSize) as BagSize,
    readyMixPricePerYd: parseNumber(f.readyMixPrice),
    bagPrice: parseNumber(f.bagPrice),
    rebarSpacingIn: Number(f.rebar) as RebarSpacing,
    footingBars: Number(f.footingBars),
  };
}

const ERROR_LABELS: Record<FieldKey, string> = {
  length: 'Length',
  width: 'Width',
  diameter: 'Diameter',
  footingLength: 'Footing length',
  trenchWidth: 'Trench width',
  depth: 'Depth',
  thickness: 'Thickness',
  waste: 'Waste factor',
  readyMixPrice: 'Ready-mix price',
  bagPrice: 'Bag price',
  volume: 'Size',
};

export function CalculatorSlab({ defaultShape = 'rectangle' }: { defaultShape?: Shape }) {
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${uid}-${k}`;
  const initial = useMemo<SlabForm>(() => ({ ...SLAB_DEFAULTS, shape: defaultShape }), [defaultShape]);

  const [form, setForm] = useState<SlabForm>(initial);
  const [committed, setCommitted] = useState<SlabForm>(initial);
  const [touched, setTouched] = useState<Set<FieldKey>>(() => new Set());
  const [showAll, setShowAll] = useState(false);
  const [ready, setReady] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => setReady(true), []);

  // Live recalculation, debounced 150 ms.
  useEffect(() => {
    if (form === committed) return;
    const t = window.setTimeout(() => setCommitted(form), 150);
    return () => window.clearTimeout(t);
  }, [form, committed]);

  const outcome = useMemo(() => calculateSlab(toSlabInput(committed)), [committed]);

  const visibleErrors: FieldErrors = useMemo(() => {
    if (outcome.ok) return {};
    const out: FieldErrors = {};
    for (const [k, v] of Object.entries(outcome.errors) as [FieldKey, string][]) {
      if (k === 'volume' || showAll || touched.has(k)) out[k] = v;
    }
    return out;
  }, [outcome, showAll, touched]);

  const errorAnnouncement = Object.entries(visibleErrors)
    .map(([k, v]) => `${ERROR_LABELS[k as FieldKey]}: ${v}`)
    .join(' ');

  const set = useCallback(<K extends keyof SlabForm>(key: K, value: SlabForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setInteracted(true);
  }, []);

  const touch = (k: FieldKey) => () =>
    setTouched((s) => {
      if (s.has(k)) return s;
      const n = new Set(s);
      n.add(k);
      return n;
    });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCommitted(form);
    setShowAll(true);
    setInteracted(true);
    // Put keyboard and screen reader users on the answer.
    requestAnimationFrame(() => resultsRef.current?.focus());
  };

  const onReset = () => {
    setForm(initial);
    setCommitted(initial);
    setTouched(new Set());
    setShowAll(false);
  };

  const err = (k: FieldKey) => visibleErrors[k];
  const errId = (k: FieldKey) => id(`err-${k}`);
  const isFooting = form.shape === 'footing';

  return (
    <div className="lg:grid lg:grid-cols-1 lg:gap-6">
      <noscript>
        <p className="mb-4 rounded border-2 border-accent p-4">
          JavaScript is off, so the numbers below won&apos;t update. Quick math: length (ft) × width (ft) × thickness
          (in) ÷ 12 ÷ 27 = cubic yards. Add 5% for waste. Divide cubic feet by 0.6 for the number of 80 lb bags.
        </p>
      </noscript>

      <form
        noValidate
        onSubmit={onSubmit}
        aria-labelledby={id('form-h')}
        className="rounded border-2 border-line bg-surface p-4 md:p-6 print:border-0 print:p-0"
      >
        <h2 id={id('form-h')} className="sr-only">
          Calculator inputs
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          <SelectField<Shape>
            id={id('shape')}
            label="Shape"
            value={form.shape}
            onChange={(v) => set('shape', v)}
            options={[
              { value: 'rectangle', label: 'Rectangle or square' },
              { value: 'circle', label: 'Circle' },
              { value: 'footing', label: 'Footing or trench' },
            ]}
          />
          <div className="hidden md:block" aria-hidden="true" />

          {form.shape === 'rectangle' ? (
            <>
              <FeetInchesPair
                idBase={id('len')}
                legend="Length"
                ft={form.lengthFt}
                inch={form.lengthIn}
                onFt={(v) => set('lengthFt', v)}
                onIn={(v) => set('lengthIn', v)}
                onBlur={touch('length')}
                error={err('length')}
              />
              <FeetInchesPair
                idBase={id('wid')}
                legend="Width"
                ft={form.widthFt}
                inch={form.widthIn}
                onFt={(v) => set('widthFt', v)}
                onIn={(v) => set('widthIn', v)}
                onBlur={touch('width')}
                error={err('width')}
              />
            </>
          ) : null}

          {form.shape === 'circle' ? (
            <FeetInchesPair
              idBase={id('dia')}
              legend="Diameter"
              ft={form.diameterFt}
              inch={form.diameterIn}
              onFt={(v) => set('diameterFt', v)}
              onIn={(v) => set('diameterIn', v)}
              onBlur={touch('diameter')}
              error={err('diameter')}
            />
          ) : null}

          {isFooting ? (
            <>
              <div>
                <UnitInput
                  id={id('flen')}
                  label="Footing length"
                  unit="ft"
                  unitSpoken="feet"
                  value={form.footingLengthFt}
                  onChange={(v) => set('footingLengthFt', v)}
                  onBlur={touch('footingLength')}
                  invalid={!!err('footingLength')}
                  describedBy={err('footingLength') ? errId('footingLength') : undefined}
                />
                <FieldError id={errId('footingLength')} message={err('footingLength')} />
              </div>
              <div>
                <UnitInput
                  id={id('fwid')}
                  label="Trench width"
                  unit="in"
                  unitSpoken="inches"
                  value={form.trenchWidthIn}
                  onChange={(v) => set('trenchWidthIn', v)}
                  onBlur={touch('trenchWidth')}
                  invalid={!!err('trenchWidth')}
                  describedBy={err('trenchWidth') ? errId('trenchWidth') : undefined}
                />
                <FieldError id={errId('trenchWidth')} message={err('trenchWidth')} />
              </div>
              <div>
                <UnitInput
                  id={id('fdep')}
                  label="Depth"
                  unit="in"
                  unitSpoken="inches"
                  value={form.depthIn}
                  onChange={(v) => set('depthIn', v)}
                  onBlur={touch('depth')}
                  invalid={!!err('depth')}
                  describedBy={err('depth') ? errId('depth') : undefined}
                  hint="Concrete depth in the trench, not the hole depth below gravel."
                />
                <FieldError id={errId('depth')} message={err('depth')} />
              </div>
            </>
          ) : null}
        </div>

        {!isFooting ? (
          <fieldset className="mt-5">
            <legend className="label">Thickness</legend>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {THICKNESS_PRESETS.map((p) => {
                const rid = id(`thk-${p.value}`);
                return (
                  <div key={p.value}>
                    <input
                      type="radio"
                      id={rid}
                      name={id('thk')}
                      value={p.value}
                      checked={form.thickness.trim() === p.value}
                      onChange={() => set('thickness', p.value)}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor={rid}
                      className="flex min-h-[52px] cursor-pointer flex-col items-center justify-center rounded border-2 border-line-strong bg-paper px-2 py-1 text-center leading-tight peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"
                    >
                      <span className="num text-lg font-bold">{p.value}&Prime;</span>
                      <span className="text-sm">{p.label}</span>
                    </label>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 max-w-[14rem]">
              <UnitInput
                id={id('thk-custom')}
                label="Custom thickness"
                unit="in"
                unitSpoken="inches"
                value={form.thickness}
                onChange={(v) => set('thickness', v)}
                onBlur={touch('thickness')}
                invalid={!!err('thickness')}
                describedBy={err('thickness') ? errId('thickness') : undefined}
              />
            </div>
            <FieldError id={errId('thickness')} message={err('thickness')} />
          </fieldset>
        ) : null}

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <SelectField<SlabForm['waste']>
            id={id('waste')}
            label="Waste factor"
            value={form.waste}
            onChange={(v) => set('waste', v)}
            options={[
              { value: '0', label: '0% (exact math only)' },
              { value: '5', label: '5% (flat, formed slab)' },
              { value: '10', label: '10% (uneven ground)' },
              { value: '15', label: '15% (rough dig, first pour)' },
            ]}
          />
          <SelectField<SlabForm['bagSize']>
            id={id('bag')}
            label="Bag size"
            value={form.bagSize}
            onChange={(v) => set('bagSize', v)}
            options={[
              { value: '80', label: '80 lb (0.60 cu ft)' },
              { value: '60', label: '60 lb (0.45 cu ft)' },
              { value: '50', label: '50 lb (0.375 cu ft)' },
            ]}
          />
          <div>
            <UnitInput
              id={id('rmp')}
              label="Ready-mix price per cubic yard"
              prefix="$"
              unitSpoken="dollars"
              value={form.readyMixPrice}
              onChange={(v) => set('readyMixPrice', v)}
              onBlur={touch('readyMixPrice')}
              invalid={!!err('readyMixPrice')}
              describedBy={err('readyMixPrice') ? errId('readyMixPrice') : undefined}
            />
            <FieldError id={errId('readyMixPrice')} message={err('readyMixPrice')} />
          </div>
          <div>
            <UnitInput
              id={id('bp')}
              label="Price per bag"
              prefix="$"
              unitSpoken="dollars"
              value={form.bagPrice}
              onChange={(v) => set('bagPrice', v)}
              onBlur={touch('bagPrice')}
              invalid={!!err('bagPrice')}
              describedBy={err('bagPrice') ? errId('bagPrice') : undefined}
            />
            <FieldError id={errId('bagPrice')} message={err('bagPrice')} />
          </div>
          {isFooting ? (
            <SelectField<SlabForm['footingBars']>
              id={id('fbars')}
              label="Rebar"
              value={form.footingBars}
              onChange={(v) => set('footingBars', v)}
              options={[
                { value: '0', label: 'None' },
                { value: '1', label: '1 continuous bar' },
                { value: '2', label: '2 continuous bars' },
                { value: '3', label: '3 continuous bars' },
              ]}
            />
          ) : (
            <SelectField<SlabForm['rebar']>
              id={id('rebar')}
              label="Rebar grid spacing"
              value={form.rebar}
              onChange={(v) => set('rebar', v)}
              options={[
                { value: '0', label: 'None' },
                { value: '12', label: '12 in on center' },
                { value: '18', label: '18 in on center' },
                { value: '24', label: '24 in on center' },
              ]}
            />
          )}
        </div>

        <div className="mt-6 print:hidden">
          <button type="submit" className="btn-primary w-full md:w-auto">
            Calculate
          </button>
        </div>

        <div className="sr-only" aria-live="polite" role="status">
          {errorAnnouncement}
        </div>
      </form>

      <ResultsPanel
        ref={resultsRef}
        outcome={outcome}
        form={committed}
        ready={ready}
        onReset={onReset}
        volumeError={visibleErrors.volume}
      />

      <StickyResultBar outcome={outcome} targetRef={resultsRef} enabled={interacted} />
    </div>
  );
}
