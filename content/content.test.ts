/**
 * Content rules, enforced so copy edits can't silently break them.
 * Every live tool: title < 60, description 140-160, subhead <= 25 words,
 * body 800-1200 words, exactly 8 FAQs of 40-70 words, no banned phrases.
 * Data clusters also need a rule year and at least one https source.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluate } from '@mdx-js/mdx';
import * as runtime from 'react/jsx-runtime';
import remarkGfm from 'remark-gfm';
import { describe, expect, it } from 'vitest';
import { ALL_TOOLS } from '../tools/registry';
import { CLUSTERS } from '../clusters/registry';

const DIR = __dirname;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const DATA_CLUSTERS = ['solar', 'legal', 'debt', 'taxes-and-pay', 'insurance'];
const BANNED = [
  /\belevate/i,
  /seamless/i,
  /\bunlock/i,
  /in today's/i,
  /fast-paced world/i,
  /whether you're a/i,
  /click here/i,
  /\bdelve/i,
  /game[- ]changer/i,
];

interface Mod {
  meta: { title: string; description: string; h1: string; subhead: string; dataYear?: number };
  faqs?: { q: string; a: string }[];
  sources?: { label: string; href?: string }[];
}

async function load(file: string): Promise<Mod> {
  const src = readFileSync(file, 'utf8');
  return (await evaluate(src, { ...(runtime as unknown as object), remarkPlugins: [remarkGfm] } as never)) as unknown as Mod;
}

/** Body words: strip exports, JSX tags, table rules and markdown punctuation. */
export function bodyWords(file: string): number {
  const src = readFileSync(file, 'utf8');
  const body = src
    .replace(/^export const[\s\S]*?^\];?$/gm, '')
    .replace(/^export const[\s\S]*?^\};?$/gm, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\|?\s*:?-{3,}.*$/gm, ' ')
    .replace(/[|#*_`>]/g, ' ');
  return words(body);
}

const live = ALL_TOOLS.filter((t) => t.status !== 'stub');

describe('flagship: concrete-slab-calculator', async () => {
  const m = await load(join(DIR, 'concrete-slab-calculator.mdx'));
  it('title tag is the spec title', () => {
    expect(m.meta.title).toBe('Concrete Slab Calculator — Cubic Yards, Bags & Cost');
  });
  it('meta description is 150-158 chars with "free" and the outputs', () => {
    expect(m.meta.description.length).toBeGreaterThanOrEqual(150);
    expect(m.meta.description.length).toBeLessThanOrEqual(158);
    expect(m.meta.description.toLowerCase()).toContain('free');
    expect(m.meta.description).toMatch(/cubic yards/i);
  });
});

describe('tool pages', () => {
  it.each(live.map((t) => [t.slug, t] as const))('%s', async (slug, t) => {
    const file = join(DIR, `${slug}.mdx`);
    expect(existsSync(file), 'content file exists').toBe(true);
    const m = await load(file);
    const raw = readFileSync(file, 'utf8');

    expect(m.meta.title.length, `title: ${m.meta.title}`).toBeLessThan(60);
    expect(m.meta.description.length, `description length ${m.meta.description.length}`).toBeGreaterThanOrEqual(140);
    expect(m.meta.description.length, `description length ${m.meta.description.length}`).toBeLessThanOrEqual(160);
    expect(words(m.meta.subhead), 'subhead words').toBeLessThanOrEqual(25);

    const body = bodyWords(file);
    expect(body, `body has ${body} words`).toBeGreaterThanOrEqual(800);
    expect(body, `body has ${body} words`).toBeLessThanOrEqual(1200);

    expect(m.faqs?.length, 'FAQ count').toBe(8);
    for (const f of m.faqs ?? []) {
      const n = words(f.a);
      expect(n, `"${f.q}" has ${n} words`).toBeGreaterThanOrEqual(40);
      expect(n, `"${f.q}" has ${n} words`).toBeLessThanOrEqual(70);
    }
    for (const re of BANNED) expect(raw, `banned phrase ${re}`).not.toMatch(re);

    if (DATA_CLUSTERS.includes(t.cluster)) {
      expect(m.meta.dataYear, 'meta.dataYear (rule year) required on data-driven tools').toBeDefined();
      const https = (m.sources ?? []).filter((s) => s.href?.startsWith('https://'));
      expect(https.length, 'at least one https primary source').toBeGreaterThanOrEqual(1);
    }
  });
});

describe('hub pages', () => {
  const hubs = CLUSTERS.filter((c) => live.some((t) => t.cluster === c.slug));
  it.each(hubs.map((c) => [c.slug] as const))('%s', async (slug) => {
    const file = join(DIR, 'hubs', `${slug}.mdx`);
    expect(existsSync(file), 'hub content file exists').toBe(true);
    const m = await load(file);
    const raw = readFileSync(file, 'utf8');
    expect(m.meta.title.length).toBeLessThan(60);
    expect(m.meta.description.length).toBeGreaterThanOrEqual(140);
    expect(m.meta.description.length).toBeLessThanOrEqual(160);
    const body = bodyWords(file);
    expect(body, `hub body has ${body} words`).toBeGreaterThanOrEqual(800);
    expect(body, `hub body has ${body} words`).toBeLessThanOrEqual(1400);
    for (const f of m.faqs ?? []) {
      const n = words(f.a);
      expect(n, `"${f.q}" has ${n} words`).toBeGreaterThanOrEqual(40);
      expect(n, `"${f.q}" has ${n} words`).toBeLessThanOrEqual(70);
    }
    for (const re of BANNED) expect(raw, `banned phrase ${re}`).not.toMatch(re);
  });
});
