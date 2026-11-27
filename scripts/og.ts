/**
 * Generates one 1200x630 Open Graph PNG per page into /public/og.
 * Run locally with `npm run og` and commit the PNGs. Not part of the build,
 * because CI images may lack the fonts librsvg needs to draw the text.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { SITE, LIVE_TOOLS, liveClusters } from '../lib/site';

const OUT = join(process.cwd(), 'public', 'og');
mkdirSync(OUT, { recursive: true });

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if ((line + ' ' + word).trim().length > max) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}

function svg(title: string, subtitle: string): string {
  const titleLines = wrap(title, 22).slice(0, 3);
  const subLines = wrap(subtitle, 52).slice(0, 2);
  const titleY = 230;
  const titleSize = 80;
  const subY = titleY + titleLines.length * (titleSize + 8) + 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#111827"/>
  <rect y="598" width="1200" height="32" fill="#C2410C"/>
  <g transform="translate(80 70)">
    <rect x="0" y="14" width="56" height="42" rx="4" fill="#C2410C"/>
    <path d="M0 28h56M0 42h56" stroke="#111827" stroke-width="4"/>
    <rect x="12" y="0" width="32" height="14" rx="3" fill="#FFFFFF"/>
    <text x="76" y="50" font-family="Arial, Helvetica, sans-serif" font-size="44" font-weight="700" fill="#FFFFFF">${esc(SITE.name)}</text>
  </g>
  ${titleLines
    .map(
      (l, i) =>
        `<text x="80" y="${titleY + i * (titleSize + 8)}" font-family="Arial, Helvetica, sans-serif" font-size="${titleSize}" font-weight="700" fill="#FFFFFF" letter-spacing="-1">${esc(l)}</text>`,
    )
    .join('\n  ')}
  ${subLines
    .map(
      (l, i) =>
        `<text x="80" y="${subY + i * 46}" font-family="Arial, Helvetica, sans-serif" font-size="36" fill="#D1D5DB">${esc(l)}</text>`,
    )
    .join('\n  ')}
  <text x="80" y="560" font-family="Arial, Helvetica, sans-serif" font-size="32" font-weight="700" fill="#FB923C">toolcrate.cloud · free, no sign-up</text>
</svg>`;
}

const jobs: { name: string; title: string; subtitle: string }[] = [
  { name: 'home', title: 'Free calculators that show their math', subtitle: 'Home projects, solar, debt, pay and taxes, rentals, insurance, trucking, invoices.' },
  { name: 'default', title: SITE.name, subtitle: SITE.tagline },
  ...liveClusters().map((c) => ({ name: `hub-${c.slug}`, title: `${c.name} Calculators`, subtitle: c.blurb })),
  ...LIVE_TOOLS.map((t) => ({ name: t.slug, title: t.name, subtitle: t.blurb })),
];

for (const j of jobs) {
  const file = join(OUT, `${j.name}.png`);
  await sharp(Buffer.from(svg(j.title, j.subtitle)))
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(file);
  console.log('wrote', file);
}
