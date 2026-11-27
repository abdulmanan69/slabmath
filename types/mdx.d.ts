// Named exports our content files use. Merges with @types/mdx's default export.
declare module '*.mdx' {
  export const meta: {
    title: string;
    description: string;
    h1: string;
    subhead: string;
    /** Tax or rule year for every figure on the page. Required on data-driven tools. */
    dataYear?: number;
  };
  export const faqs: { q: string; a: string }[] | undefined;
  export const sources: { label: string; href?: string }[] | undefined;
}
