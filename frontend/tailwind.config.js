/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    borderRadius: {
      DEFAULT: '0',
      none: '0',
      sm: '0',
      md: '0',
      lg: '0',
      xl: '0',
      '2xl': '0',
      '3xl': '0',
      full: '0',
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: '#e8400c',
          hover: '#ff4d1a',
          muted: '#7a2206',
        },
        surface: {
          DEFAULT: '#111111',
          raised: '#161616',
          border: '#222222',
          hover: '#1a1a1a',
        },
        board: {
          light: '#f0d9b5',
          dark: '#b58863',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
