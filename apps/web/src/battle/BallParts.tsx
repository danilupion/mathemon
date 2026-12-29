import type { Balls } from '@mathemon/domain/balls';

import { css } from 'styled-system/css';

const INK = '#16233d';

/** The Poké Ball being made: the parts it has, and the outline of those it's missing. */
export const BallParts = ({ parts, className }: { parts: number; className?: string }) => {
  const part = (order: number, fill: string) =>
    parts >= order
      ? { fill, stroke: INK, strokeWidth: 4 }
      : {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2.5,
          strokeDasharray: '4 4',
          opacity: 0.55,
        };
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <path d="M5 29a27 27 0 0 1 54 0H44a12.4 12.4 0 0 0-24 0z" {...part(1, '#e3283e')} />
      <path d="M5 35a27 27 0 0 0 54 0H44a12.4 12.4 0 0 1-24 0z" {...part(2, '#fff')} />
      <circle cx="32" cy="32" r="8" {...part(3, '#fff')} />
    </svg>
  );
};

/** A few balls in a row, no more than fit. */
export const WholeBalls = ({ balls }: Pick<Balls, 'balls'>) => (
  <span aria-hidden className={css({ display: 'inline-flex', gap: '1' })}>
    {Array.from({ length: Math.min(balls, 6) }, (_, index) => (
      <BallParts key={index} parts={3} className={css({ boxSize: '8' })} />
    ))}
  </span>
);
