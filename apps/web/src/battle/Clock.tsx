'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { css, cx } from 'styled-system/css';

/** The part of the time that's left when it starts to hurry. */
const HURRY = 0.25;

/** The time to answer, going by. It counts from when it's shown: only the server's own decides what's late. */
export const Clock = ({
  totalMs,
  leftMs,
  onEnd,
}: {
  totalMs: number;
  leftMs: number;
  onEnd: () => void;
}) => {
  const t = useTranslations('battle');
  const [left, setLeft] = useState(leftMs);
  const isOver = left <= 0;
  useEffect(() => {
    if (isOver) {
      onEnd();
      return undefined;
    }
    const endsAt = performance.now() + left;
    const timer = setInterval(() => setLeft(endsAt - performance.now()), 200);
    return () => clearInterval(timer);
    // It's started once, and stopped when it's over: each count doesn't start it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOver]);
  const isHurrying = left < totalMs * HURRY;
  const seconds = Math.max(0, Math.ceil(left / 1000));
  return (
    <div
      role="timer"
      aria-label={t('timeLeft', { seconds })}
      className={css({ display: 'flex', alignItems: 'center', gap: '3' })}
    >
      <div
        aria-hidden
        className={css({ flex: '1', h: '4', borderRadius: 'full', bg: 'line', overflow: 'hidden' })}
      >
        <div
          className={cx(
            css({ h: 'full', borderRadius: 'full', transition: 'width 0.2s linear' }),
            isHurrying ? css({ bg: 'retry' }) : css({ bg: 'action' }),
          )}
          style={{ width: `${Math.max(0, Math.min(100, (100 * left) / totalMs))}%` }}
        />
      </div>
      <span
        aria-hidden
        className={css({
          minW: '10',
          textAlign: 'right',
          fontWeight: 'bold',
          fontVariantNumeric: 'tabular-nums',
        })}
      >
        {seconds}
      </span>
    </div>
  );
};
