/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        wall: '#E6EBE8',
        surface: '#F7F9F8',
        ink: '#1B2B29',
        soft: '#52625F',
        edge: '#6F7F7B',
        cobalt: '#2340A8',
        cobaltDeep: '#1A3183',
        danger: '#A82A1B',
        mustard: '#E5AC25',
      },
      fontFamily: {
        sans: ['"Archivo Variable"', 'Archivo', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
