import { defineConfig } from '@pandacss/dev';

const mode = (light: string, dark: string) => ({ value: { base: light, _dark: dark } });

/**
 * The look: big, calm and easy to read. Blue is for what can be pressed; green and amber say how an answer went, never
 * red, which would scold; red is only the Pokédex's.
 */
export default defineConfig({
  preflight: true,
  include: ['./src/**/*.{ts,tsx}'],
  jsxFramework: 'react',
  outdir: 'styled-system',
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda'],
  conditions: { extend: { dark: '@media (prefers-color-scheme: dark)' } },
  globalCss: {
    html: { fontFamily: 'body', colorScheme: 'light dark', WebkitTapHighlightColor: 'transparent' },
    body: { bg: 'canvas', color: 'ink', fontSize: 'lg', lineHeight: '1.5' },
    ':focus-visible': { outline: '3px solid token(colors.action)', outlineOffset: '3px' },
    '@media (prefers-reduced-motion: reduce)': {
      '*, *::before, *::after': { animation: 'none !important', transition: 'none !important' },
    },
  },
  theme: {
    extend: {
      tokens: {
        // Made for reading easily, with a zero that has no slash, as children learn it.
        fonts: {
          body: {
            value: '"Lexend Variable", system-ui, -apple-system, sans-serif',
          },
        },
      },
      semanticTokens: {
        colors: {
          canvas: mode('#e9f0fa', '#0e1626'),
          surface: mode('#ffffff', '#1a2438'),
          sunken: mode('#f3f6fb', '#121b2d'),
          ink: mode('#16233d', '#eaf0fb'),
          muted: mode('#4c5b78', '#a9b7d1'),
          line: mode('#c3cfe2', '#36455f'),
          // Where something is typed or chosen: 3:1 against what's behind it.
          edge: mode('#71819f', '#7e8fad'),
          action: mode('#1c5bc9', '#8ab6ff'),
          actionPressed: mode('#144599', '#aeccff'),
          onAction: mode('#ffffff', '#0c1a33'),
          good: mode('#14693f', '#7fdcaa'),
          goodSoft: mode('#dcf4e6', '#133626'),
          retry: mode('#8a4b00', '#ffc46b'),
          retrySoft: mode('#ffefd2', '#3b2a0c'),
          dex: mode('#c81e3a', '#d42a46'),
        },
        shadows: {
          card: mode('0 1px 2px #16233d1f, 0 6px 20px -8px #16233d33', '0 0 0 1px #ffffff14'),
        },
      },
      keyframes: {
        arrive: {
          from: { opacity: '0', transform: 'translateY(24px) scale(0.8)' },
          to: { opacity: '1', transform: 'none' },
        },
        flee: {
          '0%': { opacity: '1', transform: 'none' },
          '100%': { opacity: '0.35', transform: 'translateX(18%)' },
        },
      },
    },
  },
});
