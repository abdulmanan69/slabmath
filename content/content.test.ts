/**
 * Content rules from the spec, enforced so copy edits can't silently break them.
 * Compiles each MDX file with the same remark plugins the site uses.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluate } from '@mdx-js/mdx';
import * as runtime from 'react/jsx-runtime';
import remarkGfm from 'remark-gfm';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../lib/site';

const DIR = join(__dirname);
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

interface Mod {
  meta: { title: string; description: string; h1: string; subhead: string };
  faqs?: { q: string; a: string }[];
}

async function load(slug: string): Promise<Mod> {
  const src = readFileSync(join(DIR, `${slug}.mdx`), 'utf8');
  const mod = await evaluate(src, { ...(runtime as never), remarkPlugins: [remarkGfm] });
  return mod as unknown as Mod;
}

/** Body words: strip exports, JSX tags, table pipes and markdown punctuation. */
function bodyWords(slug: string): number {
  const src = readFileSync(join(DIR, `${slug}.mdx`), 'utf8');
  const body = src
    .replace(/^export const[\s\S]*?^\];?$/gm, '')
    .replace(/^export const[\s\S]*?^\};?$/gm, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\|?\s*-{3,}.*$/gm, ' ')
    .replace(/[|#*_`>]/g, ' ');
  return words(body);
}

const BANNED = [/elevate/i, /seamless/i, /\bunlock/i, /in today's/i, /fast-paced world/i, /whether you're a diy/i, /click here/i];

describe('flagship: concrete-slab-calculator', async () => {
  const m = await load('concrete-slab-calculator');

  it('title tag is the spec title and under 60 chars', () => {
    expect(m.meta.title).toBe('Concrete Slab Calculator — Cubic Yards, Bags & Cost');
    expect(m.meta.title.length).toBeLessThan(60);
  });

  it('meta description is 150-158 chars and says free', () => {
    expect(m.meta.description.length).toBeGreaterThanOrEqual(150);
    expect(m.meta.description.length).toBeLessThanOrEqual(158);
    expect(m.meta.description.toLowerCase()).toContain('free');
    expect(m.meta.description).toMatch(/cubic yards/i);
  });

  it('subhead is 25 words max', () => {
    expect(words(m.meta.subhead)).toBeLessThanOrEqual(25);
  });

  it('exactly 8 FAQs, each answer 40-70 words', () => {
    expect(m.faqs).toHaveLength(8);
    for (const f of m.faqs!) {
      const n = words(f.a);
      expect(n, `"${f.q}" has ${n} words`).toBeGreaterThanOrEqual(40);
      expect(n, `"${f.q}" has ${n} words`).toBeLessThanOrEqual(70);
    }
  });

  it('body copy is 800-1200 words', () => {
    const n = bodyWords('concrete-slab-calculator');
    expect(n, `body has ${n} words`).toBeGreaterThanOrEqual(800);
    expect(n, `body has ${n} words`).toBeLessThanOrEqual(1200);
  });
});

describe('every content file', () => {
  const slugs = readdirSync(DIR)
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => f.replace(/\.mdx$/, ''));

  it.each(slugs)('%s: title < 60, description 120-160, no banned phrases', async (slug) => {
    const m = await load(slug);
    expect(m.meta.title.length, m.meta.title).toBeLessThan(60);
    expect(m.meta.description.length, m.meta.description).toBeGreaterThanOrEqual(120);
    expect(m.meta.description.length, m.meta.description).toBeLessThanOrEqual(160);
    const raw = readFileSync(join(DIR, `${slug}.mdx`), 'utf8');
    for (const re of BANNED) expect(raw, `${slug} matches ${re}`).not.toMatch(re);
  });

  it.each(slugs)('%s: FAQ answers are 40-70 words', async (slug) => {
    const m = await load(slug);
    for (const f of m.faqs ?? []) {
      const n = words(f.a);
      expect(n, `${slug}: "${f.q}" has ${n} words`).toBeGreaterThanOrEqual(40);
      expect(n, `${slug}: "${f.q}" has ${n} words`).toBeLessThanOrEqual(70);
    }
  });

  it('every phase 1 tool has a content file', () => {
    for (const t of TOOLS.filter((x) => x.status !== 'stub')) expect(slugs).toContain(t.slug);
  });
});
