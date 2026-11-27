import type { MDXComponents } from 'mdx/types';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { AdSlot } from '@/components/AdSlot';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return textOf((node as { props: { children?: ReactNode } }).props.children);
  }
  return '';
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

/** Shared element styles for every MDX copy file. Plain <a>, no client-side prefetch. */
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h2: ({ children, ...p }: ComponentPropsWithoutRef<'h2'>) => (
      <h2 id={slugify(textOf(children))} className="mt-12 scroll-mt-4 text-2xl md:text-3xl" {...p}>
        {children}
      </h2>
    ),
    h3: ({ children, ...p }: ComponentPropsWithoutRef<'h3'>) => (
      <h3 className="mt-8 text-xl" {...p}>
        {children}
      </h3>
    ),
    p: (p: ComponentPropsWithoutRef<'p'>) => <p className="mt-4 max-w-prose" {...p} />,
    ul: (p: ComponentPropsWithoutRef<'ul'>) => <ul className="mt-4 max-w-prose list-disc space-y-2 pl-6" {...p} />,
    ol: (p: ComponentPropsWithoutRef<'ol'>) => <ol className="mt-4 max-w-prose list-decimal space-y-2 pl-6" {...p} />,
    table: (p: ComponentPropsWithoutRef<'table'>) => (
      // Wrapper scrolls on its own so a wide table never scrolls the page sideways.
      <div className="mt-5 overflow-x-auto rounded border-2 border-line">
        <table className="w-full border-collapse text-left" {...p} />
      </div>
    ),
    thead: (p: ComponentPropsWithoutRef<'thead'>) => <thead className="bg-surface" {...p} />,
    th: ({ style, ...p }: ComponentPropsWithoutRef<'th'>) => (
      <th
        className="border-b-2 border-line px-3 py-2 font-bold"
        style={{ textAlign: (style?.textAlign as 'left' | 'right' | undefined) ?? 'left' }}
        scope="col"
        {...p}
      />
    ),
    td: ({ style, ...p }: ComponentPropsWithoutRef<'td'>) => (
      <td
        className="border-b border-line px-3 py-2 align-top"
        style={{ textAlign: (style?.textAlign as 'left' | 'right' | undefined) ?? 'left' }}
        {...p}
      />
    ),
    strong: (p: ComponentPropsWithoutRef<'strong'>) => <strong className="font-bold" {...p} />,
    AdSlot,
    ...components,
  };
}
