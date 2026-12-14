/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // NOAA/ECMWF Industrial Scientific Telemetry Palette
        canvas: '#090A0F',           // Void-black canvas (not Linear #010102)
        surface: {
          1: '#11131A',              // Elevated slate panel
          2: '#1A1D26',              // Secondary surface
          3: '#222634',              // Tertiary surface
        },
        hairline: {
          DEFAULT: '#222634',        // 1px crisp borders
          strong: '#2A2E3C',
          muted: '#1A1D26',
        },
        ink: {
          DEFAULT: '#F7F8F8',        // Primary text
          muted: '#D0D6E0',          // Secondary text
          subtle: '#8A8F98',         // Tertiary text
          tertiary: '#62666D',       // Quaternary text
        },
        // 5-Tier WBGT Risk Palette (Scientific Telemetry)
        risk: {
          1: '#10B981',              // Tier 1: Safe
          2: '#F59E0B',              // Tier 2: Caution
          3: '#F97316',              // Tier 3: Extreme Caution
          4: '#EF4444',              // Tier 4: Danger
          5: '#F43F5E',              // Tier 5: Extreme Deadly (Stagnation/Loo)
        },
        // Accent for interactive elements (muted lavender, not Linear's bright #5e6ad2)
        accent: {
          DEFAULT: '#7A7FAD',
          hover: '#9197C2',
          focus: '#6B71A0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Geist', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Geist Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'display-xl': ['3.5rem', { lineHeight: '1.05', letterSpacing: '-0.04em', fontWeight: '600' }],
        'display-lg': ['2.5rem', { lineHeight: '1.1', letterSpacing: '-0.03em', fontWeight: '600' }],
        'display-md': ['2rem', { lineHeight: '1.15', letterSpacing: '-0.025em', fontWeight: '600' }],
        'headline': ['1.75rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '600' }],
        'subhead': ['1.25rem', { lineHeight: '1.4', letterSpacing: '-0.01em', fontWeight: '400' }],
      },
      borderRadius: {
        'hairline': '2px',
        'panel': '8px',
        'card': '12px',
      },
    },
  },
  plugins: [],
}
