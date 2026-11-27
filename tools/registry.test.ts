/// <reference types="vite/client" />
/**
 * Wiring rules for every tool: unique slugs, valid related links, groups,
 * a config for every generic calculator, and defaults that compute cleanly.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_TOOLS } from './registry';
import { CLUSTERS, getCluster } from '../clusters/registry';
import { runConfig } from '../lib/validate';
import type { SimpleConfig } from './types';

const configModules = import.meta.glob('./*/configs.ts', { eager: true }) as Record<string, { CONFIGS: Record<string, SimpleConfig> }>;
const perTool = import.meta.glob('./*/configs/*.ts', { eager: true }) as Record<string, { default: SimpleConfig }>;
const CONFIGS: Record<string, SimpleConfig> = Object.assign(
  {},
  ...Object.values(configModules).map((m) => m.CONFIGS),
  ...Object.entries(perTool).map(([p, m]) => ({ [p.split('/').pop()!.replace(/.ts$/, '')]: m.default })),
);
const RESERVED = ['about', 'contact', 'privacy', 'terms', 'disclaimer', 'sitemap'];

describe('registry', () => {
  it('slugs are unique across tools, hubs and site pages', () => {
    const all = [...ALL_TOOLS.map((t) => t.slug), ...CLUSTERS.map((c) => c.slug), ...RESERVED];
    const dupes = all.filter((s, i) => all.indexOf(s) !== i);
    expect(dupes).toEqual([]);
  });

  it.each(ALL_TOOLS.filter((t) => t.status !== 'stub').map((t) => [t.slug, t] as const))('%s: wiring', (_s, t) => {
    // related: 3-4 real, live, distinct tools
    expect(t.related.length, 'related count').toBeGreaterThanOrEqual(3);
    expect(t.related.length, 'related count').toBeLessThanOrEqual(4);
    for (const r of t.related) {
      const rt = ALL_TOOLS.find((x) => x.slug === r);
      expect(rt, `related ${r} exists`).toBeDefined();
      expect(rt!.status, `related ${r} is live`).not.toBe('stub');
      expect(r).not.toBe(t.slug);
    }
    const cluster = getCluster(t.cluster);
    if (cluster.groups.length && t.group) expect(cluster.groups).toContain(t.group);
    expect(existsSync(join(process.cwd(), 'content', `${t.slug}.mdx`)), 'content file').toBe(true);
    const calc = t.calc ?? 'simple';
    if (calc === 'simple') {
      const cfg = CONFIGS[t.slug];
      expect(cfg, `config for ${t.slug} in tools/${t.cluster}/configs.ts`).toBeDefined();
      const r = runConfig(cfg);
      expect(r.ok, `defaults compute cleanly: ${JSON.stringify(!r.ok && r.errors)}`).toBe(true);
    }
  });
});
