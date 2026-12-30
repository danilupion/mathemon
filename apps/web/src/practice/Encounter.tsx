'use client';

import type { EncounterView, QuestionView, RoundView } from '@mathemon/domain/views';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { BallParts } from '@/battle/BallParts';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { Meadow } from '@/ui/Meadow';
import { button, card, row, stack, subtitle, title } from '@/ui/styles';

import type { RoundNames } from './Round';

import { Opened } from './Opened';
import { Reviewed } from './Reviewed';
import { StartRound } from './StartRound';

/** The part of a Poké Ball that the round has given, or what it takes to get one. */
const EarnedPart = ({
  child,
  balls: { balls, parts, earned, needed },
}: {
  child: string;
  balls: NonNullable<EncounterView['balls']>;
}) => {
  const t = useTranslations('battle');
  const isWhole = earned && parts === 0;
  return (
    <div
      className={cx(
        row,
        css({ justifyContent: 'center', px: '4', py: '3', bg: 'sunken', borderRadius: '2xl' }),
      )}
    >
      <BallParts parts={isWhole ? 3 : parts} className={css({ boxSize: '12', flexShrink: '0' })} />
      <p>{t(earned ? `earned${parts as 0 | 1 | 2}` : 'notEarned', { balls, needed })}</p>
      {isWhole && (
        <Link href={`/jugar/${child}/combate`} className={button({ look: 'outline' })}>
          {t('goToBattle')}
        </Link>
      )}
    </div>
  );
};

/** What turned up at the end of a round, and where to go from there. */
export const Encounter = ({
  encounter: { species, name, caught, opened, levelUp, mastered, balls },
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
  // What there's most to win with.
  const best = opened ? undefined : levelUp !== undefined ? 'next' : mastered ? 'home' : 'again';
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
      {opened && <Opened opened={opened} child={round.childId} />}
      {mastered && <p>{t('mastered')}</p>}
      {balls && (balls.earned || !mastered) && <EarnedPart child={round.childId} balls={balls} />}
      <div
        className={css({ display: 'flex', flexWrap: 'wrap', gap: '3', justifyContent: 'center' })}
      >
        <StartRound {...choice} level={round.level} look={best === 'again' ? 'solid' : 'outline'}>
          {t('again')}
        </StartRound>
        {next !== undefined && (
          <StartRound {...choice} level={next} look={best === 'next' ? 'solid' : 'outline'}>
            {t('harder', { level: next })}
          </StartRound>
        )}
      </div>
      <div className={css({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' })}>
        <Link href={`/ronda/${round.id}/repaso`} className={button({ look: 'quiet' })}>
          {t('review')}
        </Link>
        <Link
          href={`/jugar/${round.childId}`}
          className={button({ look: best === 'home' ? 'solid' : 'quiet' })}
        >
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
