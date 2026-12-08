/** @type {import('tailwindcss').Config} */

// CreatorOps design tokens: "a private ledger for talent".
// The stock Tailwind ramps are remapped here so every component, including
// older modals, inherits one palette:
//   neutral → "slate"/"gray"  (graphite on cool porcelain)
//   brand   → "indigo"        (bottle green; primary actions, active states)
//   support → "purple"/"blue" (harbour blue; organic content, info)
//   money   → "emerald"       (ledger green; paid, positive)
//   cut     → "amber"         (brass; only the agency's share)

const neutral = {
  50: '#F7F8F8',
  100: '#EFF1F1',
  200: '#E3E6E7',
  300: '#CDD2D4',
  400: '#9CA3A7',
  500: '#6C7479',
  600: '#51585D',
  700: '#3D4347',
  800: '#292E31',
  900: '#1A1E20',
  950: '#101315',
};

const bottle = {
  50: '#EFF5F2',
  100: '#DDEAE3',
  200: '#BAD4C6',
  300: '#8DB6A1',
  400: '#5C9179',
  500: '#3B715B',
  600: '#2B5B49',
  700: '#1E4A3B',
  800: '#183D31',
  900: '#123027',
  950: '#0A1D17',
};

const brass = {
  50: '#FBF7EF',
  100: '#F4EBD8',
  200: '#E8D5AE',
  300: '#D6B77D',
  400: '#C09A5C',
  500: '#A8834A',
  600: '#8C6A3B',
  700: '#6F5331',
  800: '#55402A',
  900: '#433324',
  950: '#261C13',
};

const harbour = {
  50: '#F1F5F8',
  100: '#E1EAF1',
  200: '#C5D5E2',
  300: '#9DB6CB',
  400: '#6F90AE',
  500: '#527593',
  600: '#405D78',
  700: '#354C62',
  800: '#2D3F51',
  900: '#273544',
  950: '#18212C',
};

const ledger = {
  50: '#EFF6F1',
  100: '#DCEDE2',
  200: '#B9DAC5',
  300: '#8CC0A1',
  400: '#5E9F7B',
  500: '#3F8160',
  600: '#2F6B4F',
  700: '#275741',
  800: '#214636',
  900: '#1C3A2D',
  950: '#0F2119',
};

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        slate: neutral,
        gray: neutral,
        indigo: bottle,
        amber: brass,
        brass,
        bottle,
        purple: harbour,
        violet: harbour,
        blue: harbour,
        sky: harbour,
        emerald: ledger,
        green: ledger,

        bg: '#F3F5F5',
        surface: '#FFFFFF',
        border: '#E1E5E6',
        ink: {
          DEFAULT: '#16191B',
          muted: '#5E666B',
          light: '#949BA0',
        },
        accent: {
          DEFAULT: '#1E4A3B',
          hover: '#183D31',
          light: '#EFF5F2',
          deep: '#0F2620',
        },
        warn: {
          DEFAULT: '#B42318',
          bg: '#FDF3F1',
          border: '#F1B8AE',
        },
        success: {
          DEFAULT: '#2F6B4F',
          bg: '#EFF6F1',
          border: '#B9DAC5',
        },
      },
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Newsreader', 'ui-serif', 'Georgia', 'serif'],
        // Monospace was used for every money figure; tabular sans reads cleaner.
        mono: ['"Schibsted Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontWeight: {
        bold: '600',
        extrabold: '600',
        black: '650',
      },
      borderRadius: {
        xl: '12px',
        '2xl': '16px',
        '3xl': '20px',
      },
      letterSpacing: {
        tightest: '-0.03em',
      },
      boxShadow: {
        raised: '0 1px 2px rgba(22, 25, 27, 0.04), 0 4px 12px -4px rgba(22, 25, 27, 0.06)',
        subtle: '0 1px 0 rgba(22, 25, 27, 0.04)',
        card: '0 1px 2px rgba(22, 25, 27, 0.05)',
        lg: '0 8px 24px -8px rgba(16, 24, 22, 0.18)',
        xl: '0 16px 40px -12px rgba(16, 24, 22, 0.22)',
        '2xl': '0 24px 56px -16px rgba(16, 24, 22, 0.30), 0 0 0 1px rgba(22, 25, 27, 0.05)',
        modal: '0 24px 56px -16px rgba(16, 24, 22, 0.30), 0 0 0 1px rgba(22, 25, 27, 0.05)',
      },
    },
  },
  plugins: [],
};
