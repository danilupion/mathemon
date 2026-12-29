'use client';

import type { EncounterView, QuestionView, RoundView } from '@mathemon/domain/views';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { PokemonImage } from '@/pokedex/PokemonImage';
import { Meadow } from '@/ui/Meadow';
import { button, card, stack, title } from '@/ui/styles';

import type { RoundNames } from './Round';

import { StartRound } from './StartRound';

/** What turned up at the end of a round, and where to go from there. */
export const Encounter = ({
  encounter: { species, name, caught },
  questions,
  round,
  names,
}: {
  encounter: EncounterView;
  questions: readonly QuestionView[];
  round: RoundView;
  names: RoundNames;
}) => {
  const t = useTranslations('round');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const total = questions.length;
  const solved = questions.filter((question) => question.solved).length;
  const choice = { child: round.childId, skill: round.skill };
  return (
    <div className={cx(card, stack(), css({ alignItems: 'center', textAlign: 'center' }))}>
      <Meadow
        className={css({
          w: 'full',
          justifyContent: 'center',
          pt: { base: '6', md: '8' },
          pb: '3',
        })}
      >
        <PokemonImage
          species={species}
          alt=""
          className={css({
            w: { base: '52', md: '64' },
            animation: caught
              ? 'arrive 0.6s ease-out'
              : 'arrive 0.6s ease-out, flee 0.8s 1s ease-in forwards',
          })}
        />
      </Meadow>
      <h1 ref={heading} tabIndex={-1} className={cx(title, css({ outline: 'none' }))}>
        {t(caught ? 'caught' : 'fled', { name })}
      </h1>
      <p>{caught ? t('caughtText', { total }) : t('fledText', { solved, total })}</p>
      <div
        className={css({ display: 'flex', flexWrap: 'wrap', gap: '3', justifyContent: 'center' })}
      >
        <StartRound {...choice} level={round.level}>
          {t('again')}
        </StartRound>
        {caught && names.nextLevel !== undefined && (
          <StartRound {...choice} level={names.nextLevel} look="outline">
            {t('harder', { level: names.nextLevel })}
          </StartRound>
        )}
      </div>
      <div className={css({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' })}>
        <Link href={`/ronda/${round.id}/repaso`} className={button({ look: 'quiet' })}>
          {t('review')}
        </Link>
        <Link href={`/jugar/${round.childId}`} className={button({ look: 'quiet' })}>
          {t('home')}
        </Link>
      </div>
    </div>
  );
};
