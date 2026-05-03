/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1A3C6E',
          dark: '#0F2548',
          light: '#2563EB',
        },
        accent: {
          DEFAULT: '#2196F3',
          dark: '#1565C0',
          light: '#64B5F6',
        },
        success: {
          DEFAULT: '#4CAF50',
          dark: '#16A34A',
          light: '#86EFAC',
        },
        warning: {
          DEFAULT: '#FF9800',
          dark: '#E65100',
          light: '#FFCB6B',
        },
        danger: {
          DEFAULT: '#F44336',
          dark: '#DC2626',
          light: '#FCA5A5',
        },
        'page-bg': '#F0F4F8',
      },
      fontFamily: {
        sans: ['Segoe UI', 'Tahoma', 'Geneva', 'Verdana', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
