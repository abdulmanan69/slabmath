/**
 * Run-level definition of done. Run after `npm run build`:  npm run gate
 * Checks the built site in /out, not just the source.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_TOOLS } from '../tools/registry';
import { CLUSTERS } from '../clusters/registry';

const OUT = join(process.cwd(), 'out');
const SITE_URL = 'https://toolcrate.cloud';
const live = ALL_TOOLS.filter((t) => t.status !== 'stub');
const results: { item: string; pass: boolean; detail: string }[] = [];
const check = (item: string, pass: boolean, detail: string) => results.push({ item, pass, detail });

if (!existsSync(OUT)) {
  console.error('gate: /out missing. Run npm run build first.');
  process.exit(1);
}

const htmlFor = (path: string) => {
  const p = path === '/' ? 'index.html' : `${path.replace(/^\//, '')}.html`;
  const f = join(OUT, p);
  return existsSync(f) ? readFileSync(f, 'utf8') : null;
};

// 1. Hubs
const liveHubs = CLUSTERS.filter((c) => live.some((t) => t.cluster === c.slug) && htmlFor(`/${c.slug}`));
check('All 9 hubs live', liveHubs.length === CLUSTERS.length && CLUSTERS.length === 9, `${liveHubs.length}/${CLUSTERS.length}: missing ${CLUSTERS.filter((c) => !liveHubs.includes(c)).map((c) => c.slug).join(', ') || 'none'}`);

// 2. Tool count
check('45+ live tools', live.length >= 45, `${live.length} live tools`);

// 3. Breadth cap
const hi = live.filter((t) => t.cluster === 'home-improvement').length;
check('home-improvement <= 40% of tools', hi / live.length <= 0.4, `${hi}/${live.length} = ${((hi / live.length) * 100).toFixed(1)}%`);

// 4. Duplicate slugs
const slugs = [...ALL_TOOLS.map((t) => t.slug), ...CLUSTERS.map((c) => c.slug)];
const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
check('Zero duplicate slugs', dupes.length === 0, dupes.join(', ') || 'none');

// 5. Words per page (visible text of <main>, tool and hub pages)
const textWords = (html: string) => {
  const main = html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? html;
  return main
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<form[\s\S]*?<\/form>/g, ' ') // calculator UI excluded
    .replace(/<section id="results"[\s\S]*?<\/section>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;
};
const short: string[] = [];
for (const path of [...live.map((t) => `/${t.slug}`), ...liveHubs.map((c) => `/${c.slug}`)]) {
  const html = htmlFor(path);
  if (!html) {
    short.push(`${path} (missing)`);
    continue;
  }
  const n = textWords(html);
  if (n < 800) short.push(`${path} (${n})`);
}
check('No tool or hub page under 800 words', short.length === 0, short.join(', ') || 'all >= 800');

// 6. Sitemap complete
const sm = existsSync(join(OUT, 'sitemap.xml')) ? readFileSync(join(OUT, 'sitemap.xml'), 'utf8') : '';
const smUrls = new Set([...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
const expected = ['/', ...liveHubs.map((c) => `/${c.slug}`), ...live.map((t) => `/${t.slug}`)].map((p) => (p === '/' ? SITE_URL : `${SITE_URL}${p}`));
const missingSm = expected.filter((u) => !smUrls.has(u));
const deadSm = [...smUrls].filter((u) => !htmlFor(u.replace(SITE_URL, '') || '/'));
check('Sitemap complete and live', missingSm.length === 0 && deadSm.length === 0, `missing: ${missingSm.length}, dead: ${deadSm.length}${missingSm.length ? ' ' + missingSm.slice(0, 5).join(' ') : ''}`);

// 7. Orphans: crawl internal links from "/" over the built HTML
const seen = new Set<string>(['/']);
const queue = ['/'];
while (queue.length) {
  const path = queue.shift()!;
  const html = htmlFor(path);
  if (!html) continue;
  for (const m of html.matchAll(/href="(\/[a-z0-9-]*)(?:#[^"]*)?"/g)) {
    const p = m[1] === '' ? '/' : m[1];
    if (p.startsWith('/_next') || p.startsWith('/og')) continue;
    if (!seen.has(p)) {
      seen.add(p);
      queue.push(p);
    }
  }
}
const orphans = expected.map((u) => u.replace(SITE_URL, '') || '/').filter((p) => !seen.has(p));
check('Zero orphans (all sitemap pages reachable from /)', orphans.length === 0, orphans.join(', ') || 'none');

// 8. Stubs not linked or indexed
const linkedStubs = ALL_TOOLS.filter((t) => t.status === 'stub' && seen.has(`/${t.slug}`)).map((t) => t.slug);
check('Stubs unlinked', linkedStubs.length === 0, linkedStubs.join(', ') || 'none');

const w = Math.max(...results.map((r) => r.item.length));
for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.item.padEnd(w)}  ${r.detail}`);
if (results.some((r) => !r.pass)) process.exit(1);
