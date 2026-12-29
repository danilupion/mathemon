import { css } from 'styled-system/css';

/** Tiles to choose from: two to a row on a phone, and as many as fit on anything wider. */
export const tiles = css({
  display: 'grid',
  gap: { base: '4', md: '5' },
  gridTemplateColumns: { base: '1fr 1fr', sm: 'repeat(auto-fill, minmax(11.5rem, 1fr))' },
});

/** A thick coloured key: it goes down when it's pressed. What's under it is a darker shade of its `--tone`. */
export const tile = css({
  '--under': 'color-mix(in oklab, var(--tone), black 26%)',
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  bg: 'var(--tone)',
  borderRadius: '3xl',
  boxShadow: '0 7px 0 var(--under)',
  transition: 'transform 0.1s, box-shadow 0.1s',
  '&:has([data-face]:active)': {
    transform: 'translateY(5px)',
    boxShadow: '0 2px 0 var(--under)',
  },
  '& form': { display: 'flex', flexDirection: 'column', flex: '1' },
});

/** The part of a tile that's pressed: its picture and its name. */
export const face = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  flex: '1',
  w: 'full',
  p: '3',
  pb: '4',
  borderRadius: '3xl',
  textAlign: 'center',
  cursor: 'pointer',
  '& img, & svg': {
    w: { base: '28', md: '32' },
    h: 'auto',
    transition: 'transform 0.2s',
  },
  '&:hover img, &:hover svg': { transform: 'translateY(-4px) rotate(-3deg) scale(1.05)' },
});

/** What a tile is called. */
export const tileName = css({
  display: 'grid',
  placeItems: 'center',
  flex: '1',
  fontFamily: 'display',
  fontSize: { base: 'xl', md: '2xl' },
  fontWeight: 'bold',
  lineHeight: '1.1',
  textWrap: 'balance',
  overflowWrap: 'anywhere',
});
