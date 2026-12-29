'use client';

import type { BattleEndView, BattleView } from '@mathemon/domain/views';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { Opened } from '@/practice/Opened';
import { Reviewed } from '@/practice/Reviewed';
import { button, card, muted, row, stack, subtitle, title } from '@/ui/styles';

import { BallParts, WholeBalls } from './BallParts';

/** How a battle ended: the one that was beaten to catch, and what went wrong with how it's done. */
export const End = ({
  battle: { childId, child, rival, balls },
  end,
  pending,
  onBall,
}: {
  battle: BattleView;
  end: BattleEndView;
  pending: boolean;
  /** Says whether to throw a ball. */
  onBall: (isThrown: boolean) => void;
}) => {
  const t = useTranslations('battle');
  const heading = useRef<HTMLHeadingElement>(null);
  // Again when it's caught, or let go.
  useEffect(() => heading.current?.focus(), [end.rival]);
  const canCatch = end.rival === 'waiting' && balls.balls > 0;
  const headline = (): string => {
    if (end.rival === 'caught') {
      return t('caught', { rival: rival.name });
    }
    if (end.won) {
      return t('won', { rival: rival.name });
    }
    return t(child.lives > 0 ? 'fled' : 'lost', { rival: rival.name, child: child.name });
  };
  const failed = end.turns.filter(({ outcome }) => outcome !== 'right');
  const right = end.turns.filter(({ outcome }) => outcome === 'right');
  return (
    <div className={stack({ gap: 'lg' })}>
      <div
        className={cx(
          card,
          stack(),
          css({ alignItems: 'center', textAlign: 'center', textWrap: 'balance' }),
        )}
      >
        <h1 ref={heading} tabIndex={-1} className={cx(title, css({ outline: 'none' }))}>
          {headline()}
        </h1>
        {canCatch && (
          <>
            <p>{t(end.isNew ? 'isNew' : 'isKnown', { rival: rival.name })}</p>
            <div className={cx(row, css({ justifyContent: 'center' }))}>
              <button
                type="button"
                className={button({ size: 'lg', look: end.isNew ? 'solid' : 'outline' })}
                aria-disabled={pending}
                onClick={() => onBall(true)}
              >
                <BallParts parts={3} className={css({ boxSize: '8' })} />
                {t('throw')}
              </button>
              <button
                type="button"
                className={button({ size: 'lg', look: end.isNew ? 'outline' : 'solid' })}
                aria-disabled={pending}
                onClick={() => onBall(false)}
              >
                {t('keep')}
              </button>
            </div>
            <p className={cx(row, muted)}>
              <WholeBalls balls={balls.balls} /> {t('balls', { balls: balls.balls })}
            </p>
          </>
        )}
        {end.won && end.rival !== 'caught' && !canCatch && (
          <>
            <p>{t('leaves', { rival: rival.name })}</p>
            {balls.balls === 0 && (
              <p className={cx(row, css({ justifyContent: 'center' }))}>
                <BallParts parts={balls.parts} className={css({ boxSize: '12' })} />
                {t(`missing${balls.parts as 0 | 1 | 2}`)}
              </p>
            )}
          </>
        )}
        {!end.won && <p>{t(balls.balls > 0 ? 'lostText' : 'tryAgain')}</p>}
        {end.opened && <Opened opened={end.opened} child={childId} />}
        {!canCatch && (
          <div className={cx(row, css({ justifyContent: 'center' }))}>
            <Link
              href={`/jugar/${childId}/combate`}
              className={button({ look: end.opened ? 'outline' : 'solid' })}
            >
              {t('another')}
            </Link>
            <Link href={`/jugar/${childId}`} className={button({ look: 'quiet' })}>
              {t('home')}
            </Link>
          </div>
        )}
      </div>
      {failed.length > 0 && (
        <section className={stack()} aria-labelledby="failed">
          <h2 id="failed" className={subtitle}>
            {t('toLearn')}
          </h2>
          <ol className={stack()}>
            {failed.map(({ question, outcome }) => (
              <Reviewed
                key={question.id}
                question={question}
                tries={1}
                isLate={outcome === 'late'}
                isExplained
              />
            ))}
          </ol>
        </section>
      )}
      {right.length > 0 && (
        <details>
          <summary
            className={css({ cursor: 'pointer', color: 'action', fontWeight: 'semibold', py: '2' })}
          >
            {t('rightOnes', { count: right.length })}
          </summary>
          <ol className={cx(stack(), css({ pt: '2' }))}>
            {right.map(({ question }) => (
              <Reviewed key={question.id} question={question} tries={1} />
            ))}
          </ol>
        </details>
      )}
    </div>
  );
};
