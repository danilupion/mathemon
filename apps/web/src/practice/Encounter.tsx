'use client';

import type { EncounterView, QuestionView, RoundView } from '@mathemon/domain/views';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { PokemonImage } from '@/pokedex/PokemonImage';
import { Meadow } from '@/ui/Meadow';
import { button, card, stack, subtitle, title } from '@/ui/styles';

import type { RoundNames } from './Round';

import { Reviewed } from './Reviewed';
import { StartRound } from './StartRound';

/** What turned up at the end of a round, and where to go from there. */
export const Encounter = ({
  encounter: { species, name, caught, opened, levelUp },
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
  const failed = questions.filter((question) => question.solved !== true);
  const atFirst = questions.filter(
    ({ solved, attempts }) => solved === true && attempts.length === 1,
  ).length;
  const next = levelUp ?? (caught ? names.nextLevel : undefined);
  const choice = { child: round.childId, skill: round.skill };
  const met = (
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
      <p>
        {caught
          ? t('caughtText', { total })
          : t(round.tries > 1 ? 'fledTextFirst' : 'fledText', { solved: atFirst, total })}
      </p>
      {levelUp !== undefined && <p className={subtitle}>{t('levelUp', { level: levelUp })}</p>}
      {opened && (
        <section
          aria-labelledby="opened"
          className={cx(
            stack(),
            css({
              w: 'full',
              alignItems: 'center',
              p: '5',
              borderRadius: '2xl',
              bg: 'sunken',
              animation: 'arrive 0.6s 0.8s ease-out backwards',
            }),
          )}
        >
          <h2 id="opened" className={subtitle}>
            {t('opened', { region: opened.name })}
          </h2>
          <div className={css({ display: 'flex', w: 'full', justifyContent: 'center', gap: '2' })}>
            {opened.starters.map((starter) => (
              <PokemonImage
                key={starter}
                species={starter}
                alt=""
                className={css({ minW: '0', flex: '1', maxW: '32' })}
              />
            ))}
          </div>
          <p>{t('openedText')}</p>
          <Link href={`/jugar/${round.childId}`} className={button({ size: 'lg' })}>
            {t('chooseStarter')}
          </Link>
        </section>
      )}
      <div
        className={css({ display: 'flex', flexWrap: 'wrap', gap: '3', justifyContent: 'center' })}
      >
        <StartRound
          {...choice}
          level={round.level}
          look={opened || levelUp !== undefined ? 'outline' : 'solid'}
        >
          {t('again')}
        </StartRound>
        {next !== undefined && (
          <StartRound
            {...choice}
            level={next}
            look={levelUp !== undefined && !opened ? 'solid' : 'outline'}
          >
            {t('harder', { level: next })}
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
  if (round.correction === 'each' || failed.length === 0) {
    return met;
  }
  return (
    <div className={stack({ gap: 'lg' })}>
      {met}
      <section className={stack()} aria-labelledby="failed">
        <h2 id="failed" className={subtitle}>
          {t('toLearn')}
        </h2>
        <ol className={stack()}>
          {failed.map((question) => (
            <Reviewed key={question.id} question={question} tries={round.tries} isExplained />
          ))}
        </ol>
      </section>
    </div>
  );
};
