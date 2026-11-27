/**
 * Ad placeholder. Reserves the exact space a unit will take so nothing shifts
 * when real ads load (CLS). No ad code ships until AdSense approves the site.
 * To go live: replace the inner placeholder with the <ins class="adsbygoogle">
 * unit for each slot and keep the wrapper and its min-height.
 *
 * in-content: 300x250 medium rectangle
 * leaderboard: 728x90 from 768px up, 320x100 below (728 can't fit a phone)
 * sidebar: 300x600 half-page, desktop only
 */
type Variant = 'in-content' | 'leaderboard' | 'sidebar';

const SIZES: Record<Variant, { box: string; label: string }> = {
  'in-content': { box: 'h-[250px] w-full max-w-[300px]', label: '300 × 250' },
  leaderboard: { box: 'h-[100px] w-full max-w-[320px] md:h-[90px] md:max-w-[728px]', label: '728 × 90 / 320 × 100' },
  sidebar: { box: 'h-[600px] w-[300px]', label: '300 × 600' },
};

export function AdSlot({ variant }: { variant: Variant }) {
  const s = SIZES[variant];
  return (
    <div className={`${variant === 'sidebar' ? '' : 'my-8'} flex flex-col items-center print:hidden`}>
      <p className="mb-1 text-xs text-muted">Advertisement</p>
      <div
        className={`${s.box} flex items-center justify-center rounded border-2 border-dashed border-line bg-surface text-sm text-muted`}
        data-ad-slot={variant}
      >
        <span aria-hidden="true">{s.label}</span>
      </div>
    </div>
  );
}
