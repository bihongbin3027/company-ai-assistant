/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 中性背景
        app: '#fafaf9',
        elevated: '#ffffff',
        sidebar: '#f5f5f4',
        hover: '#efefee',
        active: '#e7e5e4',
        // 文本
        text: {
          primary: '#1c1917',
          secondary: '#57534e',
          muted: '#a8a29e',
          inverse: '#ffffff',
        },
        // 边框
        border: {
          DEFAULT: '#e7e5e4',
          strong: '#d6d3d1',
        },
        // 主色
        primary: {
          DEFAULT: '#4f46e5',
          hover: '#4338ca',
          soft: '#eef2ff',
        },
        accent: '#7c3aed',
        // 状态色
        success: {
          DEFAULT: '#16a34a',
          soft: '#dcfce7',
        },
        warning: {
          DEFAULT: '#d97706',
          soft: '#fef3c7',
        },
        danger: {
          DEFAULT: '#dc2626',
          soft: '#fee2e2',
        },
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '14px',
        xl: '20px',
        '2xl': '28px',
      },
      boxShadow: {
        xs: '0 1px 2px rgba(0,0,0,0.04)',
        sm: '0 2px 4px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.06)',
        md: '0 4px 12px rgba(0,0,0,0.06), 0 2px 4px rgba(0,0,0,0.04)',
        lg: '0 12px 32px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.04)',
        xl: '0 24px 64px rgba(0,0,0,0.12), 0 8px 24px rgba(0,0,0,0.06)',
        'primary-glow': '0 4px 12px rgba(79,70,229,0.15), 0 0 0 4px #eef2ff',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        // 对齐原设计 token, 避免默认 Tailwind 字号偏大
        xs:   ['12px', { lineHeight: '1.5' }],
        sm:   ['13px', { lineHeight: '1.5' }],
        base: ['14px', { lineHeight: '1.6' }],
        md:   ['15px', { lineHeight: '1.6' }],
        lg:   ['17px', { lineHeight: '1.6' }],
        xl:   ['20px', { lineHeight: '1.4' }],
        '2xl':['24px', { lineHeight: '1.3' }],
        '3xl':['30px', { lineHeight: '1.2' }],
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateX(-8px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        pulse: {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '1' },
        },
        typing: {
          '0%, 60%, 100%': { transform: 'translateY(0)', opacity: '0.4' },
          '30%': { transform: 'translateY(-4px)', opacity: '1' },
        },
        'gradient-text': {
          '0%, 100%': { 'background-position': '0% 50%' },
          '50%': { 'background-position': '100% 50%' },
        },
      },
      animation: {
        'fade-in': 'fade-in 320ms cubic-bezier(0.4, 0, 0.2, 1) both',
        'slide-in': 'slide-in 200ms cubic-bezier(0.4, 0, 0.2, 1) both',
        'pulse-slow': 'pulse 1s ease-in-out infinite',
        'spin-slow': 'spin 1s linear infinite',
        typing: 'typing 1.4s ease-in-out infinite',
        'typing-delay-1': 'typing 1.4s ease-in-out 0.2s infinite',
        'typing-delay-2': 'typing 1.4s ease-in-out 0.4s infinite',
        'gradient-text': 'gradient-text 8s ease infinite',
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
      },
      transitionTimingFunction: {
        'ease-out-soft': 'cubic-bezier(0, 0, 0.2, 1)',
        'ease-spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};
