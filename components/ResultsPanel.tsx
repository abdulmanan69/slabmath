'use client';

import { forwardRef, useState } from 'react';
import { BAG_YIELD_CU_FT, bagsPerYard, parseNumber, toFeet, type CalcOutcome, type SlabResult } from '@/lib/concrete';
import { fmt, fmtFeetInches, fmtMoney, fmtUpTo, fmtYd } from '@/lib/format';
import type { SlabForm } from './CalculatorSlab';
import { SITE } from '@/lib/site-config';

interface Props {
  outcome: CalcOutcome;
  form: SlabForm;
  /** False during server render and before hydration. */
  ready: boolean;
  onReset: () => void;
  volumeError?: string;
}

export function describeShape(f: SlabForm): string {
  if (f.shape === 'rectangle') {
    const L = toFeet(parseNumber(f.lengthFt, 0), parseNumber(f.lengthIn, 0));
    const W = toFeet(parseNumber(f.widthFt, 0), parseNumber(f.widthIn, 0));
    return `${fmtFeetInches(L)} × ${fmtFeetInches(W)} rectangle, ${fmtUpTo(parseNumber(f.thickness))} in thick`;
  }
  if (f.shape === 'circle') {
    const D = toFeet(parseNumber(f.diameterFt, 0), parseNumber(f.diameterIn, 0));
    return `${fmtFeetInches(D)} circle, ${fmtUpTo(parseNumber(f.thickness))} in thick`;
  }
  return `${fmtUpTo(parseNumber(f.footingLengthFt))} ft footing, ${fmtUpTo(parseNumber(f.trenchWidthIn))} in wide, ${fmtUpTo(parseNumber(f.depthIn))} in deep`;
}

export function summarySentence(r: SlabResult): string {
  const about = `That's about ${fmtYd(r.cubicYardsExact)} cubic yards.`;
  if (r.route === 'bags') {
    return `${about} Buy ${fmt(r.bags)} bags of ${r.bagSize} lb mix. On a pour this small, bags beat a truck.`;
  }
  const order = `Order ${fmtYd(r.cubicYardsOrder)} yards and keep ${r.spareBags} bags on hand for the corners.`;
  if (r.routeNote === 'short-load') return `${about} ${order} Ask the plant about its short-load fee before you book.`;
  return `${about} ${order}`;
}

function rebarText(r: SlabResult, f: SlabForm): string {
  if (r.rebarLinearFt === 0) return 'None selected';
  if (r.shape === 'footing') return `${fmtUpTo(r.rebarLinearFt, 1)} linear ft, ${f.footingBars} continuous`;
  return `${fmtUpTo(r.rebarLinearFt, 1)} linear ft at ${f.rebar} in grid`;
}

export function buildCopyText(r: SlabResult, f: SlabForm): string {
  return [
    `${SITE.name} concrete estimate`,
    `${describeShape(f)}, ${r.wastePct}% waste`,
    `Order: ${fmtYd(r.cubicYardsOrder)} cu yd (exact ${fmtYd(r.cubicYardsExact)}, ${fmt(r.volumeWithWasteCuFt, 1)} cu ft)`,
    `Bags: ${fmt(r.bags)} x ${r.bagSize} lb`,
    `Weight: ${fmt(r.weightLb)} lb`,
    `Rebar: ${r.rebarSticks} x 10 ft sticks (${rebarText(r, f)})`,
    ...(r.shape === 'footing' ? [] : [`Sub-base: ${fmtYd(r.subBaseCuYdOrder)} cu yd of 4 in compacted gravel`]),
    `Bagged material: ${fmtMoney(r.bagCost)} (${fmt(r.bags)} x ${fmtMoney(parseNumber(f.bagPrice))})`,
    `Ready-mix: ${fmtMoney(r.readyMixCost)} (${fmtYd(r.cubicYardsOrder)} yd x ${fmtMoney(parseNumber(f.readyMixPrice))}, before delivery fees)`,
    `${SITE.url}${typeof window === 'undefined' ? '/concrete-slab-calculator' : window.location.pathname}`,
    'Estimate only. Verify with your supplier.',
  ].join('\n');
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function Stat({
  label,
  value,
  sub,
  badge,
  highlight,
}: {
  label: string;
  value: string;
  sub: string;
  badge?: string;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded border-2 p-3 ${highlight ? 'border-accent' : 'border-line'} bg-paper`}>
      <dt className="text-sm font-bold text-muted">{label}</dt>
      <dd className="mt-1">
        <span className="num block text-2xl font-bold">{value}</span>
        <span className="mt-0.5 block text-sm text-muted">{sub}</span>
        {badge ? (
          <span className="mt-2 inline-block rounded bg-accent px-2 py-0.5 text-sm font-bold text-on-accent">{badge}</span>
        ) : null}
      </dd>
    </div>
  );
}

export const ResultsPanel = forwardRef<HTMLElement, Props>(function ResultsPanel(
  { outcome, form, ready, onReset, volumeError },
  ref,
) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const r = outcome.ok ? outcome.result : null;
  const dash = '—';

  const onCopy = async () => {
    if (!r) return;
    const ok = await copyToClipboard(buildCopyText(r, form));
    setCopied(ok ? 'ok' : 'fail');
    window.setTimeout(() => setCopied('idle'), 2500);
  };

  const bagSize = Number(form.bagSize) as 80 | 60 | 50;
  const shortLoad = r?.routeNote === 'short-load';

  return (
    <section
      id="results"
      ref={ref}
      tabIndex={-1}
      aria-labelledby="results-h"
      className="mt-6 scroll-mt-4 rounded border-2 border-ink p-4 outline-none md:p-6 lg:mt-0"
    >
      <h2 id="results-h" className="text-xl">
        Your numbers
      </h2>

      <div aria-live="polite" aria-atomic="true">
        <p className="mt-3 text-sm font-bold text-muted">Cubic yards to order</p>
        <p className="num text-5xl font-bold leading-none text-accent" style={{ fontSize: '48px' }}>
          {r ? fmtYd(r.cubicYardsOrder) : dash}
          {r ? <span className="ml-2 text-2xl text-ink">yd³</span> : null}
        </p>
        <p className="num mt-2 text-sm text-muted">
          {r
            ? `${fmtYd(r.cubicYardsExact)} yd³ exact · ${fmt(r.volumeWithWasteCuFt, 1)} cu ft with ${r.wastePct}% waste`
            : 'Fill in the highlighted fields to see your numbers.'}
        </p>
        {/* Fixed-height slot: guidance before hydration, plain-language summary after. No layout shift. */}
        <p className="mt-3 min-h-[4.8em] font-bold md:min-h-[3.2em]">
          {volumeError ? (
            <span className="text-danger">{volumeError}</span>
          ) : !ready ? (
            <>
              Example shown: {describeShape(form)}. If these numbers don&apos;t change when you type, use the formula in
              the next section.
            </>
          ) : r ? (
            summarySentence(r)
          ) : (
            'Waiting on valid sizes.'
          )}
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-3">
        <Stat
          label="Bags needed"
          value={r ? fmt(r.bags) : dash}
          sub={`${bagSize} lb bags · ${bagsPerYard(bagSize)} per yard · ${BAG_YIELD_CU_FT[bagSize]} cu ft each`}
        />
        <Stat
          label="Total weight"
          value={r ? `${fmt(r.weightLb)} lb` : dash}
          sub={r ? `${fmt(r.weightLb / 2000, 1)} tons at 150 lb/cu ft` : '150 lb per cu ft'}
        />
        <Stat
          label="Rebar sticks"
          value={r ? fmt(r.rebarSticks) : dash}
          sub={r ? `10 ft sticks · ${rebarText(r, form)}` : '10 ft sticks'}
        />
        {form.shape !== 'footing' ? (
          <Stat
            label="Sub-base gravel"
            value={r ? `${fmtYd(r.subBaseCuYdOrder)} yd³` : dash}
            sub="4 in compacted gravel under the slab"
          />
        ) : null}
        <Stat
          label="Bagged material cost"
          value={r ? fmtMoney(r.bagCost) : dash}
          sub={r ? `${fmt(r.bags)} bags × ${fmtMoney(parseNumber(form.bagPrice))}` : 'bags × bag price'}
          badge={r?.route === 'bags' ? 'Better for small pours' : undefined}
          highlight={r?.route === 'bags'}
        />
        <Stat
          label="Ready-mix cost"
          value={r ? fmtMoney(r.readyMixCost) : dash}
          sub={
            r
              ? `${fmtYd(r.cubicYardsOrder)} yd × ${fmtMoney(parseNumber(form.readyMixPrice))}, before delivery and short-load fees`
              : 'yards × price per yard'
          }
          badge={r?.route === 'ready-mix' ? (shortLoad ? 'Best here, check short-load fee' : 'Best for this pour') : undefined}
          highlight={r?.route === 'ready-mix'}
        />
      </dl>

      <div className="mt-5 flex flex-wrap gap-3 print:hidden">
        <button type="button" className="btn-primary" onClick={onCopy} disabled={!r}>
          {copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy results'}
        </button>
        <button type="button" className="btn-secondary" onClick={onReset}>
          Reset
        </button>
        <button type="button" className="btn-secondary" onClick={() => window.print()}>
          Print
        </button>
        <span className="sr-only" role="status" aria-live="polite">
          {copied === 'ok' ? 'Results copied to clipboard.' : copied === 'fail' ? 'Copy failed. Select the numbers and copy them by hand.' : ''}
        </span>
      </div>

      <div className="mt-6 border-t-2 border-line pt-4">
        <h3 className="text-lg">Same-day tips</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-6">
          <li>Order 5–10% over. A short pour leaves a cold joint you can&apos;t hide.</li>
          <li>Over 1 yard, don&apos;t mix bags in a wheelbarrow. Rent a mixer or call a truck.</li>
          <li>Keep it damp and off-limits. Wait 7 days before you put a load on it.</li>
        </ol>
      </div>
    </section>
  );
});
