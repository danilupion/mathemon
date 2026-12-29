import { css, cva } from 'styled-system/css';

/** Anything pressed: at least 48 px tall, for small fingers. */
export const button = cva({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2',
    minH: '12',
    px: '5',
    borderRadius: 'xl',
    borderWidth: '2px',
    fontWeight: 'bold',
    textAlign: 'center',
    textDecoration: 'none',
    cursor: 'pointer',
    transition: 'background-color 0.15s, transform 0.1s',
    _active: { transform: 'translateY(1px)' },
    // Not while the page loads, which would flicker.
    '&:is(:disabled:not([data-loading]), [aria-disabled=true])': {
      opacity: '0.55',
      cursor: 'default',
    },
  },
  variants: {
    look: {
      solid: {
        bg: 'action',
        borderColor: 'action',
        color: 'onAction',
        _hover: { bg: 'actionPressed', borderColor: 'actionPressed' },
      },
      outline: {
        bg: 'surface',
        borderColor: 'edge',
        color: 'ink',
        _hover: { borderColor: 'action' },
      },
      quiet: {
        bg: 'transparent',
        borderColor: 'transparent',
        color: 'action',
        px: '3',
        _hover: { textDecoration: 'underline' },
      },
      // Google's own colours for its button, the same on light and dark.
      google: {
        bg: 'white',
        borderColor: '#747775',
        color: '#1f1f1f',
        _hover: { bg: '#f2f2f2' },
      },
      danger: { bg: 'dex', borderColor: 'dex', color: 'white' },
    },
    size: { md: {}, lg: { minH: '16', px: '8', fontSize: 'xl' } },
  },
  defaultVariants: { look: 'solid', size: 'md' },
});

/** Where something is typed or chosen. */
export const control = css({
  w: 'full',
  minH: '12',
  px: '4',
  bg: 'surface',
  color: 'ink',
  borderWidth: '2px',
  borderColor: 'edge',
  borderRadius: 'xl',
});

export const card = css({
  bg: 'surface',
  borderRadius: '2xl',
  boxShadow: 'card',
  p: { base: '5', md: '6' },
});

export const stack = cva({
  base: { display: 'flex', flexDirection: 'column' },
  variants: { gap: { sm: { gap: '2' }, md: { gap: '4' }, lg: { gap: '8' } } },
  defaultVariants: { gap: 'md' },
});

export const row = css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3' });

export const title = css({
  fontFamily: 'display',
  fontSize: { base: '3xl', md: '5xl' },
  fontWeight: 'extrabold',
  lineHeight: '1.1',
  textWrap: 'balance',
});

export const subtitle = css({
  fontFamily: 'display',
  fontSize: '2xl',
  fontWeight: 'bold',
  lineHeight: '1.2',
});

export const muted = css({ color: 'muted' });

export const link = css({
  color: 'action',
  fontWeight: 'semibold',
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
});

/** Only for screen readers. */
export const unseen = css({ srOnly: true });
