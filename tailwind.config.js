/** @type {import('tailwindcss').Config} */

// CreatorOps design tokens.
// The stock Tailwind ramps (slate, indigo, purple, emerald…) are remapped here so
// every component, including older modals, inherits one palette:
//   neutral  → "slate"   (cool paper greys with a faint green cast)
//   brand    → "indigo"  (aubergine; used for primary actions and the sidebar)
//   support  → "purple"/"violet"/"blue" (dusty harbour blue; organic content, info)
//   money    → "emerald" (deep ledger green)

const neutral = {
  50: '#F6F7F5',
  100: '#EEF0EC',
  200: '#E1E4DF',
  300: '#C9CDC6',
  400: '#9BA19A',
  500: '#6E756E',
  600: '#535A54',
  700: '#3E443F',
  800: '#2A2F2B',
  900: '#1C201D',
  950: '#121513',
};

const aubergine = {
  50: '#F8F3F7',
  100: '#EFE4ED',
  200: '#DEC8DA',
  300: '#C39EBD',
  400: '#A1709A',
  500: '#804C78',
  600: '#663A61',
  700: '#512C4D',
  800: '#3C2040',
  900: '#2C1730',
  950: '#1D0F20',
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
        indigo: aubergine,
        purple: harbour,
        violet: harbour,
        blue: harbour,
        sky: harbour,
        emerald: ledger,
        green: ledger,

        bg: '#F4F5F2',
        surface: '#FFFFFF',
        border: '#E3E5E0',
        ink: {
          DEFAULT: '#1B1E1C',
          muted: '#626963',
          light: '#959B95',
        },
        accent: {
          DEFAULT: '#512C4D',
          hover: '#3C2040',
          light: '#F8F3F7',
          deep: '#2C1730',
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
        xl: '10px',
        '2xl': '12px',
        '3xl': '14px',
      },
      boxShadow: {
        subtle: '0 1px 0 rgba(27, 30, 28, 0.04)',
        card: '0 1px 2px rgba(27, 30, 28, 0.05)',
        lg: '0 8px 24px -8px rgba(29, 15, 32, 0.18)',
        xl: '0 16px 40px -12px rgba(29, 15, 32, 0.22)',
        '2xl': '0 24px 56px -16px rgba(29, 15, 32, 0.30), 0 0 0 1px rgba(27, 30, 28, 0.05)',
        modal: '0 24px 56px -16px rgba(29, 15, 32, 0.30), 0 0 0 1px rgba(27, 30, 28, 0.05)',
      },
    },
  },
  plugins: [],
};
