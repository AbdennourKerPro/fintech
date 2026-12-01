/** @type {import('tailwindcss').Config} */

/**
 * Thème « Midnight Galaxy » (theme-factory) : violet profond, bleu cosmique, lavande, argent.
 * L'app est toujours en sombre. La gamme « stone », utilisée partout, est teintée de violet
 * pour que tout l'écran suive le thème.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        galaxy: {
          base: '#2b1e3e', // Deep Purple
          cosmic: '#4a4e8f', // Cosmic Blue
          lavender: '#a490c2', // Lavender
          silver: '#e6e6fa', // Silver
        },
        stone: {
          50: '#f6f5fd',
          100: '#e6e6fa',
          200: '#d3cdea',
          300: '#bdb2da',
          400: '#a490c2',
          500: '#9d8fbb',
          600: '#7a6a99',
          700: '#4f4270',
          800: '#3a2b55',
          900: '#2b1e3e',
          950: '#1c1329',
        },
        brand: {
          50: '#efeefa',
          100: '#cfcaf0',
          600: '#5d62a8',
          700: '#4a4e8f',
          800: '#393c70',
        },
      },
      fontFamily: {
        // Texte : conçue pour qu'aucun chiffre ne se confonde avec un autre.
        sans: ['"Atkinson Hyperlegible"', 'system-ui', 'sans-serif'],
        // Titres et montants : large et géométrique, la voix « galaxie » de l'app.
        display: ['"Unbounded Variable"', '"Atkinson Hyperlegible"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
