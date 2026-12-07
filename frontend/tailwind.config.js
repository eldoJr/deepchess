/** @type {import('tailwindcss').Config} */

/** Maps a CSS variable holding an "R G B" triplet to a Tailwind colour that supports /alpha. */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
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
      full: '9999px',
    },
    extend: {
      colors: {
        ink: {
          DEFAULT: v('ink'),
          raised: v('ink-raised'),
          sunken: v('ink-sunken'),
          line: v('ink-line'),
          'line-strong': v('ink-line-strong'),
        },
        bone: {
          DEFAULT: v('bone'),
          dim: v('bone-dim'),
          faint: v('bone-faint'),
        },
        primary: {
          DEFAULT: v('primary'),
          hover: v('primary-hover'),
          muted: v('primary-muted'),
          ink: v('on-primary'),
        },
        surface: {
          DEFAULT: v('surface'),
          raised: v('surface-raised'),
          border: v('ink-line'),
          hover: v('surface-hover'),
        },
        good: v('good'),
        warn: v('warn'),
        bad: v('bad'),
        info: v('info'),
        board: {
          light: 'var(--sq-light)',
          dark: 'var(--sq-dark)',
        },
        // Neutral scale is themed so legacy text-zinc-* classes follow light/dark.
        zinc: {
          50: v('zinc-50'),
          100: v('zinc-100'),
          200: v('zinc-200'),
          300: v('zinc-300'),
          400: v('zinc-400'),
          500: v('zinc-500'),
          600: v('zinc-600'),
          700: v('zinc-700'),
          800: v('zinc-800'),
          900: v('zinc-900'),
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'JetBrains Mono', 'ui-monospace', 'monospace'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
      },
      letterSpacing: {
        display: '-0.04em',
        label: '0.14em',
      },
      transitionTimingFunction: {
        expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      transitionDuration: {
        400: '400ms',
        600: '600ms',
      },
    },
  },
  plugins: [],
};
