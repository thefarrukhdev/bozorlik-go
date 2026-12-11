/**
 * BozorlikGo design tokens — "chek" (till receipt) direction.
 *
 * Paper + ink with a single pomegranate (anor) accent. Crisp 1px borders,
 * small radii, no soft shadows. Numbers are set in a monospace face.
 *
 * Scale names (`brand`, `accent`, `surface`) are kept so existing class names
 * keep resolving; their meaning changed:
 *   brand   -> ink scale (primary actions, text emphasis)
 *   accent  -> anor red (the only colour; CTAs and live/attention states)
 *   surface -> paper
 *
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F1F0EA',
          100: '#E6E4DB',
          200: '#D2CFC3',
          500: '#6B6A63',
          600: '#33342F',
          700: '#0B0C0F',
          800: '#1C1D21',
          900: '#000000',
        },
        accent: {
          50: '#FDF1EE',
          100: '#FADCD5',
          400: '#E4573D',
          500: '#D23A1E',
          600: '#B02E16',
        },
        surface: {
          canvas: '#F6F5F1',
          card: '#FCFBF8',
          muted: '#EEEDE7',
          border: '#DDDACF',
        },
      },
      fontFamily: {
        sans: [
          'var(--font-sans)',
          'Onest',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          'var(--font-mono)',
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'monospace',
        ],
        serif: [
          'var(--font-serif)',
          'Cormorant Garamond',
          'ui-serif',
          'Georgia',
          'serif',
        ],
      },
      // No soft glows: depth comes from 1px borders. `elevated` is reserved
      // for overlays (modals, drawers) that must separate from the page.
      boxShadow: {
        xs: 'none',
        sm: 'none',
        DEFAULT: 'none',
        md: 'none',
        card: 'none',
        elevated: '0 12px 32px -16px rgba(11, 12, 15, 0.35)',
      },
      // Small, uniform radii. Overriding the large steps keeps every existing
      // `rounded-2xl` / `rounded-3xl` usage on-brand without touching callers.
      borderRadius: {
        sm: '2px',
        DEFAULT: '3px',
        md: '4px',
        lg: '4px',
        xl: '5px',
        '2xl': '6px',
        '3xl': '8px',
      },
    },
  },
};
