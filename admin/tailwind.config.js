/** Tailwind theme generated from design tokens (docs/design.md §3). Values live in src/styles/tokens.css. */
const v = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1440px' },
    extend: {
      colors: {
        bg: { primary: v('bg-primary'), secondary: v('bg-secondary'), tertiary: v('bg-tertiary') },
        label: { primary: v('label-primary'), secondary: v('label-secondary'), tertiary: v('label-tertiary') },
        separator: v('separator'),
        stroke: v('stroke'),
        'table-head': v('table-head'),
        fill: { primary: v('fill-primary'), secondary: v('fill-secondary'), tertiary: v('fill-tertiary') },
        tint: { text: v('tint-text'), fill: v('tint-fill'), bg: v('tint-bg') },
        'on-tint': v('on-tint'),
        scrim: v('scrim'),
        module: {
          place: v('module-place'), 'place-bg': v('module-place-bg'),
          festival: v('module-festival'), 'festival-bg': v('module-festival-bg'),
          quest: v('module-quest'), 'quest-bg': v('module-quest-bg'),
          experience: v('module-experience'), 'experience-bg': v('module-experience-bg'),
          nature: v('module-nature'), 'nature-bg': v('module-nature-bg'),
          passport: v('module-passport'), 'passport-bg': v('module-passport-bg'),
        },
        status: {
          success: v('status-success'), 'success-bg': v('status-success-bg'),
          warning: v('status-warning'), 'warning-bg': v('status-warning-bg'),
          danger: v('status-danger'), 'danger-bg': v('status-danger-bg'),
          info: v('status-info'), 'info-bg': v('status-info-bg'),
        },
      },
      borderRadius: { xs: '6px', sm: '10px', md: '14px', lg: '20px', xl: '28px', sheet: '32px', full: '999px' },
      boxShadow: { e1: v('shadow-1'), e2: v('shadow-2'), e3: v('shadow-3') },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      // Console type scale (design.md §3.2 "Console shkalasi") — names kept so all screens follow it
      fontSize: {
        'large-title': ['2rem', { lineHeight: '2.5rem', letterSpacing: '-0.02em', fontWeight: '700' }],
        title1: ['1.5rem', { lineHeight: '2rem', letterSpacing: '-0.018em', fontWeight: '700' }],
        title2: ['1.25rem', { lineHeight: '1.75rem', letterSpacing: '-0.015em', fontWeight: '600' }],
        title3: ['1.125rem', { lineHeight: '1.5rem', letterSpacing: '-0.012em', fontWeight: '600' }],
        headline: ['1rem', { lineHeight: '1.5rem', letterSpacing: '-0.011em', fontWeight: '600' }],
        body: ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '-0.006em' }],
        'body-long': ['0.875rem', { lineHeight: '1.375rem', letterSpacing: '-0.006em' }],
        callout: ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '-0.006em' }],
        subhead: ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '-0.006em' }],
        footnote: ['0.8125rem', { lineHeight: '1.125rem', letterSpacing: '-0.003em' }],
        caption1: ['0.75rem', { lineHeight: '1rem' }],
        caption2: ['0.6875rem', { lineHeight: '0.8125rem', letterSpacing: '0.005em' }],
        'numeric-xl': ['2.125rem', { lineHeight: '2.5rem', letterSpacing: '-0.02em', fontWeight: '700' }],
      },
      spacing: { 13: '3.25rem', 15: '3.75rem', 18: '4.5rem', 30: '7.5rem' },
      transitionTimingFunction: { sheet: 'cubic-bezier(.32,.72,0,1)' },
      keyframes: {
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        pulseDot: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.35' } },
        sheetIn: { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        stamp: {
          '0%': { transform: 'scale(1.4) rotate(-12deg)', opacity: '0' },
          '60%': { transform: 'scale(.96) rotate(-3deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(-4deg)', opacity: '1' },
        },
        confetti: {
          '0%': { transform: 'translateY(-10vh) rotate(0)', opacity: '1' },
          '100%': { transform: 'translateY(90vh) rotate(540deg)', opacity: '0' },
        },
        toastIn: { from: { transform: 'translateY(-120%)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: {
        shimmer: 'shimmer 1.4s linear infinite',
        'pulse-dot': 'pulseDot 1.6s ease-in-out infinite',
        'sheet-in': 'sheetIn 400ms cubic-bezier(.32,.72,0,1)',
        'fade-in': 'fadeIn 200ms ease-out',
        stamp: 'stamp 450ms cubic-bezier(.34,1.4,.64,1) both',
        confetti: 'confetti 1.8s ease-in forwards',
        'toast-in': 'toastIn 300ms cubic-bezier(.32,.72,0,1)',
      },
    },
  },
  plugins: [],
};
