import { defineConfig } from '@pandacss/dev';

const mode = (light: string, dark: string) => ({ value: { base: light, _dark: dark } });

/**
 * The look: big, bright and easy to read. Choosing what to play is colourful, each thing in the colour of its Pokémon;
 * a question is calm. There, blue is for what can be pressed; green and amber say how an answer went, never red, which
 * would scold; red is only the Pokédex's.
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
          // Round and loud, for titles and names.
          display: { value: '"Baloo 2 Variable", "Lexend Variable", system-ui, sans-serif' },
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
          dex: mode('#c81e3a', '#c0243e'),
          // The meadow, by day and by night.
          skyTop: mode('#8fd2ff', '#0b1838'),
          skyLow: mode('#d8f1ff', '#27406f'),
          cloud: mode('#ffffff', '#31487a'),
          sun: mode('#ffe066', '#eef3ff'),
          hillFar: mode('#a5dd84', '#234a33'),
          hillNear: mode('#79c661', '#1a3a28'),
          // Each type of Pokémon, behind it: the ink is read on all of them.
          type: {
            normal: mode('#eadfc9', '#574d3b'),
            fire: mode('#ffb585', '#7d3d19'),
            water: mode('#94d1ff', '#1f527f'),
            grass: mode('#a9e08c', '#2f5e28'),
            electric: mode('#ffe067', '#6b5612'),
            ice: mode('#b4ecee', '#23595c'),
            fighting: mode('#f7ae93', '#773724'),
            poison: mode('#d6adf0', '#573472'),
            ground: mode('#e8c68f', '#664c22'),
            flying: mode('#bccfff', '#374b83'),
            psychic: mode('#dcbcff', '#563a80'),
            bug: mode('#d2e572', '#515d17'),
            rock: mode('#dacb9f', '#5a4f30'),
            ghost: mode('#c0b3e4', '#44386b'),
            dragon: mode('#b0baff', '#39448c'),
            dark: mode('#b9b0ac', '#423b38'),
            steel: mode('#c4d5e2', '#3d5160'),
            fairy: mode('#ffbcdd', '#77305a'),
          },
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
        // A battle's.
        breathe: { '50%': { transform: 'translateY(-3%)' } },
        attackRight: {
          '35%': { transform: 'translateX(-12%)' },
          '60%': { transform: 'translateX(55%) translateY(-10%) rotate(6deg)' },
        },
        attackLeft: {
          '35%': { transform: 'translateX(12%)' },
          '60%': { transform: 'translateX(-55%) translateY(-10%) rotate(-6deg)' },
        },
        hit: {
          '20%, 60%': { transform: 'translateX(9%)', opacity: '0.35' },
          '40%, 80%': { transform: 'translateX(-9%)', opacity: '1' },
        },
        dodge: { '50%': { transform: 'translateY(-32%) scale(0.94)' } },
        faint: { '100%': { transform: 'translateY(28%) rotate(-12deg)', opacity: '0.35' } },
        caughtBall: {
          '0%': { transform: 'translate(-180%, -40%) rotate(-540deg) scale(0.6)' },
          '35%': { transform: 'none' },
          '50%, 80%': { transform: 'rotate(-18deg)' },
          '65%, 95%': { transform: 'rotate(18deg)' },
        },
      },
    },
  },
});
