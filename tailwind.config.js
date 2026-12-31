/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4f9',
          100: '#dce6f2',
          200: '#b9cde6',
          300: '#89aad4',
          400: '#5480bc',
          500: '#315ea0',
          600: '#214884',
          700: '#19396b',
          800: '#132b52',
          900: '#0b1d3a',
          950: '#061124',
        },
        brand: {
          DEFAULT: '#0b1d3a',
          hover: '#132b52',
          accent: '#2563eb',
          muted: '#f8fafc',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
