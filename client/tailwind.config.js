/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ig: {
          blue: '#0095F6',
          blueHover: '#1877F2',
          red: '#FF3040',
          border: '#DBDBDB',
          darkBorder: '#262626',
          surface: '#FAFAFA',
          darkSurface: '#121212',
          muted: '#737373',
          darkMuted: '#A8A8A8',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        logo: ['"Grand Hotel"', 'cursive'],
      },
    },
  },
  plugins: [],
};
