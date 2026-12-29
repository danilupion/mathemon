import type { PropsWithChildren } from 'react';

import { css, cx } from 'styled-system/css';

const cloud = css({ position: 'absolute', h: 'auto', fill: 'cloud' });

const Cloud = ({ className }: { className: string }) => (
  <svg viewBox="0 0 100 40" aria-hidden className={cx(cloud, className)}>
    <path d="M18 40a14 14 0 0 1 2-27.8A22 22 0 0 1 61 11a16 16 0 0 1 22 8 10.6 10.6 0 0 1-1 21z" />
  </svg>
);

/** The grass where Pokémon turn up, by day or, on a dark screen, by night. What's in it stands on the ground. */
export const Meadow = ({ className, children }: PropsWithChildren<{ className?: string }>) => (
  <div
    className={cx(
      css({
        position: 'relative',
        overflow: 'hidden',
        isolation: 'isolate',
        display: 'flex',
        borderRadius: '3xl',
        bg: 'linear-gradient(token(colors.skyTop), token(colors.skyLow) 75%)',
      }),
      className,
    )}
  >
    <span
      className={css({
        position: 'absolute',
        zIndex: '-1',
        top: '4',
        right: '5',
        boxSize: { base: '10', md: '14' },
        borderRadius: 'full',
        bg: 'sun',
      })}
    />
    <Cloud className={css({ zIndex: '-1', top: '5', left: '6%', w: '20' })} />
    <Cloud className={css({ zIndex: '-1', top: '8', right: '24%', w: '14' })} />
    <svg
      viewBox="0 0 800 120"
      preserveAspectRatio="none"
      aria-hidden
      className={css({
        position: 'absolute',
        zIndex: '-1',
        left: '0',
        bottom: '0',
        w: 'full',
        h: '45%',
      })}
    >
      <path
        className={css({ fill: 'hillFar' })}
        d="M0 46C120 4 240 4 380 44S660 84 800 26V120H0z"
      />
      <path
        className={css({ fill: 'hillNear' })}
        d="M0 84C150 50 300 60 440 82S700 96 800 70V120H0z"
      />
    </svg>
    {children}
  </div>
);
