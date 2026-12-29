'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { button, card, stack } from '@/ui/styles';

const TIMES = Array.from({ length: 10 }, (_, index) => index + 1);

const line = css({
  display: 'flex',
  alignItems: 'center',
  gap: '0.35em',
  px: '4',
  minH: '14',
  borderRadius: 'xl',
  fontFamily: 'display',
  fontSize: { base: '3xl', md: '4xl' },
  fontWeight: 'bold',
  fontVariantNumeric: 'tabular-nums',
  _odd: { bg: 'sunken' },
});

const result = css({ minW: '2.4em' });

/** What covers a result: tapped, it goes away. */
const cover = css({
  minH: '12',
  bg: 'action',
  color: 'onAction',
  borderRadius: 'lg',
  textAlign: 'center',
  cursor: 'pointer',
});

/** A times table to read aloud, whose results can be covered to say them by heart. */
export const TimesTable = ({ table }: { table: number }) => {
  const t = useTranslations('learn');
  const [covered, setCovered] = useState<ReadonlySet<number>>(new Set());
  const isCovering = covered.size > 0;
  return (
    <div className={cx(card, stack())}>
      <div>
        <button
          type="button"
          className={button({ look: 'outline' })}
          onClick={() => setCovered(new Set(isCovering ? [] : TIMES))}
        >
          {t(isCovering ? 'uncover' : 'cover')}
        </button>
      </div>
      <ol
        className={css({
          display: 'grid',
          rowGap: '1',
          columnGap: '4',
          md: {
            gridTemplateColumns: '1fr 1fr',
            gridTemplateRows: 'repeat(5, auto)',
            gridAutoFlow: 'column',
          },
        })}
      >
        {TIMES.map((times) => {
          const question = `${table} × ${times}`;
          return (
            <li key={times} className={line}>
              <span>{question} =</span>
              {covered.has(times) ? (
                <button
                  type="button"
                  aria-label={t('show', { question })}
                  className={cx(result, cover)}
                  onClick={() => setCovered(new Set([...covered].filter((one) => one !== times)))}
                >
                  ?
                </button>
              ) : (
                <span className={result}>{table * times}</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
};
