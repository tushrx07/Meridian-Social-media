/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        subtle: 'var(--color-bg-subtle)',
        hover: 'var(--color-bg-hover)',
        border: 'var(--color-border)',
        'border-strong': 'var(--color-border-strong)',
        fg: 'var(--color-text)',
        muted: 'var(--color-text-secondary)',
        inverse: 'var(--color-text-inverse)',
        accent: 'var(--color-accent)',
        'accent-hover': 'var(--color-accent-hover)',
        'accent-subtle': 'var(--color-accent-subtle)',
        like: 'var(--color-like)',
        danger: 'var(--color-danger)',
        'danger-hover': 'var(--color-danger-hover)',
        success: 'var(--color-success)',
        /* Legacy aliases kept temporarily during migration */
        ig: {
          blue: 'var(--color-accent)',
          blueHover: 'var(--color-accent-hover)',
          red: 'var(--color-like)',
          border: 'var(--color-border)',
          darkBorder: 'var(--color-border)',
          surface: 'var(--color-bg-subtle)',
          darkSurface: 'var(--color-bg-subtle)',
          muted: 'var(--color-text-secondary)',
          darkMuted: 'var(--color-text-secondary)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
      },
      borderRadius: {
        chip: 'var(--radius-chip)',
        media: 'var(--radius-media)',
        modal: 'var(--radius-modal)',
      },
      boxShadow: {
        floating: 'var(--shadow-floating)',
        toast: 'var(--shadow-toast)',
      },
      screens: {
        rail: '1264px',
        aside: '1160px',
      },
    },
  },
  plugins: [],
};
