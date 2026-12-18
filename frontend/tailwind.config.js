/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F7F8',
        surface: '#FFFFFF',
        ink: '#15242C',
        muted: '#64747D',
        accent: {
          DEFAULT: '#086B68',
          hover: '#065552',
          secondary: '#347D83',
          subtle: '#EDF3F3',
        },
        line: '#DFE5E7',
        clinical: {
          DEFAULT: '#BC4949',
          subtle: '#F9ECEC',
        },
        immerse: {
          bg: '#081219',
          surface: '#101E27',
          border: '#1D313D',
          muted: '#8DA3B0',
        },
      },
      fontFamily: {
        heading: ['Manrope', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '6px',
        lg: '10px',
        xl: '12px',
      },
      spacing: {
        sidebar: '248px',
        topbar: '60px',
      },
    },
  },
  plugins: [],
};
