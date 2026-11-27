'use client';

import { useEffect, useState, type RefObject } from 'react';
import type { CalcOutcome } from '@/lib/concrete';
import { fmt, fmtYd } from '@/lib/format';

/**
 * Mobile only. Once the user has changed an input, pins the answer to the
 * bottom of the screen while the full results panel is still below the fold,
 * so they can edit dimensions and watch the number. Hides once the panel is
 * on screen or scrolled past. Fixed positioning, so it never shifts layout.
 * Duplicate of the live region, so hidden from assistive tech.
 */
export function StickyResultBar({
  outcome,
  targetRef,
  enabled,
}: {
  outcome: CalcOutcome;
  targetRef: RefObject<HTMLElement>;
  enabled: boolean;
}) {
  const [below, setBelow] = useState(false);

  useEffect(() => {
    const el = targetRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setBelow(!entry.isIntersecting && entry.boundingClientRect.top > 0),
      { threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [targetRef]);

  if (!enabled || !below || !outcome.ok) return null;
  const r = outcome.result;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-accent bg-ink text-paper lg:hidden print:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <a
        href="#results"
        tabIndex={-1}
        className="mx-auto flex min-h-[56px] max-w-page items-center justify-between gap-3 px-4 text-paper no-underline"
      >
        <span className="num text-2xl font-bold">
          {fmtYd(r.cubicYardsOrder)} yd³
          <span className="ml-2 hidden text-base font-normal min-[375px]:inline">
            · {fmt(r.bags)} × {r.bagSize} lb bags
          </span>
        </span>
        <span className="font-bold underline">Details</span>
      </a>
    </div>
  );
}
