/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--p-bg)',
        panel: 'var(--p-panel)',
        field: 'var(--p-field)',
        subtle: 'var(--p-surface)',
        ink: 'var(--p-ink)',
        body: 'var(--p-body)',
        muted: 'var(--p-muted)',
        outline: 'var(--p-outline)',
        line: 'var(--p-line)',
        accent: {
          DEFAULT: 'var(--p-accent)',
          ink: 'var(--p-on-accent)',
          secondary: 'var(--p-accent-secondary)',
          surface: 'var(--p-accent-surface)',
        },
      },
      fontFamily: {
        sans: ['var(--font-text)'],
        display: ['var(--font-display)'],
      },
    },
  },
  plugins: [],
};
