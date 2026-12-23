/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#101418',
        moss: '#12261C',
        neon: '#A8FF60',
        amber: '#FFC857',
        speaker: '#D93434',
        wood: '#75452E',
        cream: '#F5EBD8',
        night: '#19243A',
        violet: '#915BFF',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        body: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 12px rgba(168,255,96,.45), 0 0 2px rgba(168,255,96,.9)',
        amber: '0 0 14px rgba(255,200,87,.35)',
        panel: '0 12px 40px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.05)',
      },
    },
  },
  plugins: [],
};
