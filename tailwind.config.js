/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4fa',
          100: '#d6e4f2',
          600: '#2a649b',
          700: '#1f4e79',
          800: '#173b5c',
        },
      },
    },
  },
  plugins: [],
};
