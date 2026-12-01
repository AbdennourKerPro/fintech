/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--p-bg)',
        subtle: 'var(--p-surface)',
        ink: 'var(--p-ink)',
        body: '#454a45',
        muted: 'var(--p-muted)',
        outline: '#868e85',
        line: '#dce1db',
        accent: {
          DEFAULT: 'var(--p-accent)',
          hover: '#16532c',
          secondary: '#81ae8b',
          surface: '#eaf2eb',
          line: '#cddfce',
        },
      },
      fontFamily: {
        sans: ['var(--font-text)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)'],
      },
    },
  },
  plugins: [],
};
