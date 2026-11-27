import type { Config } from 'tailwindcss';

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './tools/**/*.{ts,tsx}',
    './content/**/*.mdx',
    './mdx-components.tsx',
  ],
  theme: {
    screens: {
      sm: '480px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    },
    extend: {
      colors: {
        ink: v('ink'),
        paper: v('paper'),
        surface: v('surface'),
        muted: v('muted'),
        accent: v('accent'),
        'on-accent': v('on-accent'),
        success: v('success'),
        danger: v('danger'),
        line: v('line'),
        'line-strong': v('line-strong'),
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '8px',
      },
      maxWidth: {
        page: '1200px',
        prose: '68ch',
      },
    },
  },
  plugins: [],
};

export default config;
