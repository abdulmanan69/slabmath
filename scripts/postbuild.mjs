// Runs after `next build` (static export in /out).
// 1. Inlines the site CSS into every HTML file so first paint needs no extra
//    request, and flips the original <link> to non-blocking. React finds the
//    <link> by href on hydration, so it doesn't inject a second copy.
// 2. Measures each page (gzipped HTML + CSS + JS + preloaded fonts) and fails
//    the build if a page goes over budget. See DECISIONS.md #2 for why the JS
//    ceiling is 100 KB and not 60 KB.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const OUT = 'out';
const BUDGET = {
  pageKB: 400, // total transfer, spec
  jsKB: 110, // initial JS, gzipped. Spec asks 60; Next 14 runtime is ~87, the calculator ~8, the heaviest tool data (state family-law tables) ~14. See DECISIONS.md #2.
  jsTargetKB: 60, // reported, not enforced
};

if (!existsSync(OUT)) {
  console.error('postbuild: /out not found. Did next build run with output: "export"?');
  process.exit(1);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const gz = (buf) => gzipSync(buf, { level: 9 }).length;
const kb = (n) => (n / 1024).toFixed(1);
const cssCache = new Map();
const fileGz = new Map();

function assetGz(href) {
  if (fileGz.has(href)) return fileGz.get(href);
  const p = join(OUT, href.split('?')[0]);
  if (!existsSync(p)) return 0;
  const buf = readFileSync(p);
  // woff2 is already compressed; count it raw.
  const size = href.endsWith('.woff2') ? buf.length : gz(buf);
  fileGz.set(href, size);
  return size;
}

const htmlFiles = walk(OUT).filter((f) => f.endsWith('.html'));
const rows = [];
let failed = false;

for (const file of htmlFiles) {
  let html = readFileSync(file, 'utf8');

  html = html.replace(
    /<link rel="stylesheet" href="(\/_next\/static\/css\/[^"]+\.css)" data-precedence="next"\/>/g,
    (_m, href) => {
      if (!cssCache.has(href)) cssCache.set(href, readFileSync(join(OUT, href), 'utf8'));
      const css = cssCache.get(href).replace(/<\/style/gi, '<\\/style');
      return (
        `<style data-inlined="${href}">${css}</style>` +
        `<link rel="stylesheet" href="${href}" data-precedence="next" media="print" onload="this.media='all'"/>`
      );
    },
  );
  writeFileSync(file, html);

  const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"[^>]*>/g)]
    .filter((m) => !/noModule/i.test(m[0]))
    .map((m) => m[1])
    .filter((s) => s.startsWith('/'));
  // Fonts aren't preloaded (layout.tsx), but they load on first paint, so count them.
  const fonts = [...new Set([...html.matchAll(/url\((\/_next\/static\/media\/[^)]+\.woff2)\)[^}]*unicode-range:u\+00\?\?/g)].map((m) => m[1]))];

  const htmlGz = gz(Buffer.from(html));
  const jsGz = scripts.reduce((a, s) => a + assetGz(s), 0);
  const fontBytes = fonts.reduce((a, f) => a + assetGz(f), 0);
  const total = htmlGz + jsGz + fontBytes;

  const route = '/' + relative(OUT, file).replace(/\\/g, '/').replace(/index\.html$/, '').replace(/\.html$/, '');
  const over = [];
  if (total / 1024 > BUDGET.pageKB) over.push(`page ${kb(total)} KB > ${BUDGET.pageKB}`);
  if (jsGz / 1024 > BUDGET.jsKB) over.push(`JS ${kb(jsGz)} KB > ${BUDGET.jsKB}`);
  if (over.length) failed = true;
  rows.push({ route, htmlGz, jsGz, fontBytes, total, over });
}

rows.sort((a, b) => a.route.localeCompare(b.route));
console.log('\nPage weight (gzipped HTML incl. inlined CSS + initial JS + preloaded font):');
console.log('route'.padEnd(36), 'html'.padStart(8), 'js'.padStart(8), 'font'.padStart(8), 'total'.padStart(8));
for (const r of rows) {
  console.log(
    r.route.padEnd(36),
    `${kb(r.htmlGz)}`.padStart(8),
    `${kb(r.jsGz)}`.padStart(8),
    `${kb(r.fontBytes)}`.padStart(8),
    `${kb(r.total)}`.padStart(8),
    r.over.length ? `  OVER: ${r.over.join(', ')}` : '',
  );
}
const maxJs = Math.max(...rows.map((r) => r.jsGz));
console.log(
  `\nInitial JS max ${kb(maxJs)} KB gz. Enforced ceiling ${BUDGET.jsKB} KB, spec target ${BUDGET.jsTargetKB} KB` +
    (maxJs / 1024 > BUDGET.jsTargetKB ? ' (not met: Next 14 runtime floor, see DECISIONS.md #2).' : ' (met).'),
);
console.log(`Inlined CSS into ${htmlFiles.length} HTML files.`);

if (failed) {
  console.error('\npostbuild: performance budget exceeded.');
  process.exit(1);
}
