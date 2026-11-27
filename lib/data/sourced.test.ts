/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import type { Sourced } from './sourced';

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts', '!./sourced.ts'], { eager: true }) as Record<
  string,
  Record<string, unknown>
>;

function collect(v: unknown, path: string, out: { path: string; s: Sourced<unknown> }[], seen = new Set<unknown>()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return;
  seen.add(v);
  if ('sourceUrl' in (v as object)) {
    out.push({ path, s: v as Sourced<unknown> });
    return;
  }
  for (const [k, child] of Object.entries(v as object)) collect(child, `${path}.${k}`, out, seen);
}

describe('sourced data', () => {
  const entries = Object.entries(modules);

  it.each(entries.length ? entries : [['(no data modules yet)', {}]])('%s: every figure has year, https source, review date; one year per module', (_file, mod) => {
    const found: { path: string; s: Sourced<unknown> }[] = [];
    collect(mod, 'module', found);
    for (const { path, s } of found) {
      expect(Number.isInteger(s.year) && s.year >= 2020 && s.year <= 2030, `${path}: year`).toBe(true);
      expect(typeof s.source === 'string' && s.source.length > 3, `${path}: source name`).toBe(true);
      expect(/^https:\/\/\S+$/.test(s.sourceUrl), `${path}: sourceUrl must be https`).toBe(true);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(s.reviewedOn), `${path}: reviewedOn YYYY-MM-DD`).toBe(true);
      expect(s.value !== undefined && s.value !== null, `${path}: value`).toBe(true);
    }
    const years = new Set(found.map((f) => f.s.year));
    expect(years.size <= 1, `mixed years in one module: ${[...years].join(', ')}`).toBe(true);
  });
});
