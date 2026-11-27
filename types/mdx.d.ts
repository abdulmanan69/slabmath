// Named exports our content files use. Merges with @types/mdx's default export.
declare module '*.mdx' {
  export const meta: {
    title: string;
    description: string;
    h1: string;
    subhead: string;
  };
  export const faqs: { q: string; a: string }[] | undefined;
  export const sources: { label: string; href?: string }[] | undefined;
}
