import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#080A10',
          900: '#0D111B',
          800: '#121826',
          700: '#1A2233',
        },
        frost: '#F4F5F8',
        muted: '#9299A8',
        ember: {
          DEFAULT: '#D94450',
          light: '#F26A75',
          dark: '#A82C38',
        },
        gold: {
          DEFAULT: '#D9B36C',
          light: '#F2D49A',
          dark: '#A88643',
        },
        arcane: {
          DEFAULT: '#789BFF',
          light: '#A9C0FF',
          dark: '#4F6FD1',
        },
      },
      fontFamily: {
        sans: ['"Manrope Variable"', 'Manrope', 'system-ui', 'sans-serif'],
        display: ['"Unbounded Variable"', 'Unbounded', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 24px 70px -28px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
        'glow-ember': '0 0 42px -8px rgba(217, 68, 80, 0.65)',
        'glow-gold': '0 0 42px -8px rgba(217, 179, 108, 0.55)',
        'glow-arcane': '0 0 42px -8px rgba(120, 155, 255, 0.55)',
      },
      backgroundImage: {
        'ember-gradient': 'linear-gradient(135deg, #E45863 0%, #D94450 45%, #A82C38 100%)',
        'gold-gradient': 'linear-gradient(135deg, #F2D49A 0%, #D9B36C 50%, #A88643 100%)',
        'arcane-gradient': 'linear-gradient(135deg, #A9C0FF 0%, #789BFF 50%, #4F6FD1 100%)',
      },
    },
  },
  plugins: [],
} satisfies Config;
