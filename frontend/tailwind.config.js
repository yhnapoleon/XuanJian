/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          bg: '#0a0a14',
          card: '#1a1a2e',
          border: '#2a1f3d',
        },
        gold: {
          light: '#f0d080',
          DEFAULT: '#c9a96e',
          dark: '#8b6508',
        },
        vermilion: {
          DEFAULT: '#8b0000',
          light: '#c44444',
        },
        jade: {
          DEFAULT: '#2d5a27',
          light: '#4a7c3f',
        },
        paper: '#f5f0e8',
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Source Han Serif SC"', 'serif'],
      },
      animation: {
        'ink-flow': 'inkFlow 8s ease-in-out infinite',
        'coin-spin': 'coinSpin 2s ease-out',
        'yao-appear': 'yaoAppear 0.6s ease-out',
        'fade-up': 'fadeUp 0.5s ease-out',
        'pulse-gold': 'pulseGold 2s infinite',
      },
      keyframes: {
        inkFlow: {
          '0%, 100%': { backgroundPosition: '0% 0%' },
          '50%': { backgroundPosition: '100% 100%' },
        },
        coinSpin: {
          '0%': { transform: 'rotateY(0deg) scale(0.5)', opacity: '0' },
          '100%': { transform: 'rotateY(720deg) scale(1)', opacity: '1' },
        },
        yaoAppear: {
          '0%': { transform: 'scaleX(0)', opacity: '0' },
          '100%': { transform: 'scaleX(1)', opacity: '1' },
        },
        fadeUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        pulseGold: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(201, 169, 110, 0.4)' },
          '50%': { boxShadow: '0 0 0 10px rgba(201, 169, 110, 0)' },
        },
      },
    },
  },
  plugins: [],
}
