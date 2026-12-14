/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ThermoGuard-XAI palette (derived from colors.jpeg: Merino #F5EEDD, Rock Blue #84B3CE, Venice Blue #16587B)
        canvas: 'var(--canvas)',
        surface: {
          DEFAULT: 'var(--surface)',
          1: 'var(--surface)',
          2: 'var(--surface-2)',
        },
        border: {
          DEFAULT: 'var(--border)',
          strong: 'var(--border)',
          muted: 'var(--surface-2)',
        },
        hairline: {
          DEFAULT: 'var(--border)',
          strong: 'var(--border)',
          muted: 'var(--surface-2)',
        },
        ink: {
          DEFAULT: 'var(--text)',
          muted: 'var(--text-muted)',
          subtle: 'var(--text-muted)',
          tertiary: 'var(--text-muted)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          deep: 'var(--accent-deep)',
          hover: 'var(--accent)',
          focus: 'var(--accent)',
        },
        // 5-Tier Heat-Risk Palette (palette extended with 4 harmonized warm hues)
        risk: {
          1: '#84B3CE',   // Normal
          2: '#E6C873',   // Caution
          3: '#EE9B47',   // Extreme Caution
          4: '#EE7050',   // Danger
          5: '#F2566A',   // Extreme Danger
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