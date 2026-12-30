import type { ReactNode } from 'react';

import { leftToCatch } from '@mathemon/domain/pokemon/encounter';
import { yearName } from '@mathemon/domain/skills';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { PokemonImage } from '@/pokedex/PokemonImage';
import { toneOf } from '@/pokedex/tone';
import { Types } from '@/pokedex/Types';
import { Dialog } from '@/ui/Dialog';
import { button, muted, stack, unseen } from '@/ui/styles';
import { face, tile, tileName } from '@/ui/tiles';

import type { SkillToPlay, TopicToPlay } from './topics';

import { StartRound } from './StartRound';

/** On a tile, to choose another level: a pill, so it isn't taken for part of the name. */
const levelButton = css({
  alignSelf: 'center',
  minH: '12',
  px: '5',
  mb: '4',
  bg: 'surface',
  color: 'ink',
  borderRadius: 'full',
  fontWeight: 'bold',
  fontSize: 'md',
  cursor: 'pointer',
  _after: { content: '" ▾"', color: 'action' },
  _hover: { color: 'action' },
});

/** On the corner of what's worth going back to. */
const Due = async () => (
  <p
    className={css({
      position: 'absolute',
      top: '-2',
      right: '-1',
      px: '3',
      py: '1',
      bg: 'surface',
      borderRadius: 'full',
      boxShadow: 'card',
      fontSize: 'sm',
      fontWeight: 'bold',
      transform: 'rotate(3deg)',
      pointerEvents: 'none',
    })}
  >
    {(await getTranslations('child'))('due')}
  </p>
);

/** A skill: a tap on it starts a round at the child's level. Another level is behind the button at its foot. */
export const SkillTile = async ({
  skill,
  level,
  due,
  mastered,
  child,
  caught,
}: SkillToPlay & { child: string; caught: ReadonlySet<number> }) => {
  const t = await getTranslations('child');
  const left = leftToCatch(skill, caught);
  // Going back to it after so long is worth one round.
  const isDone = (each: number): boolean => !due && mastered.includes(each);
  return (
    <li className={cx(tile, toneOf(skill.mascot))}>
      <StartRound
        child={child}
        skill={skill.id}
        level={level}
        className={face}
        label={`${t('start')}: ${skill.name}`}
      >
        <PokemonImage species={skill.mascot} alt="" />
        <span className={tileName}>{skill.name}</span>
      </StartRound>
      {due && <Due />}
      <div className={css({ px: '1', pb: '4', textAlign: 'center' })}>
        <Types types={skill.pokemon} />
        <p className={css({ pt: '1.5', fontSize: 'sm' })}>
          {isDone(level) ? t('mastered') : t('left', { left })}
        </p>
      </div>
      <Dialog
        open={t('level', { level })}
        label={t('levelsOf', { level, skill: skill.name })}
        className={levelButton}
        title={skill.name}
        cancel={t('close')}
      >
        <p>
          {t('levels')} {!due && mastered.length > 0 && t('levelsMastered')}
        </p>
        <ol className={stack({ gap: 'sm' })}>
          {skill.levels.map(({ name, year }, index) => (
            <li key={name}>
              <StartRound
                child={child}
                skill={skill.id}
                level={index + 1}
                className={cx(
                  button({ look: index + 1 === level ? 'solid' : 'outline' }),
                  css({ w: 'full', justifyContent: 'flex-start', textAlign: 'left', py: '2' }),
                )}
              >
                <span className={unseen}>{t('startLevel', { level: index + 1 })}</span>
                <span aria-hidden className={css({ fontFamily: 'display', fontSize: '2xl' })}>
                  {index + 1}
                </span>
                <span className={css({ flex: '1' })}>{name}</span>
                <span className={css({ fontSize: 'sm', fontWeight: 'normal', textAlign: 'right' })}>
                  {yearName(year)}
                  {isDone(index + 1) && (
                    <b className={css({ display: 'block' })}>{t('levelMastered')}</b>
                  )}
                </span>
              </StartRound>
            </li>
          ))}
        </ol>
      </Dialog>
    </li>
  );
};

/** A topic, with its Pokémon in front and those of two of its skills behind. */
export const TopicTile = ({
  topic,
  now,
  child,
}: Pick<TopicToPlay, 'topic' | 'now'> & { child: string }) => {
  const others = topic.skills
    .map(({ mascot }) => mascot)
    .filter((mascot) => mascot !== topic.mascot)
    .slice(0, 2);
  return (
    <li className={cx(tile, toneOf(topic.mascot))}>
      <Link href={`/jugar/${child}/tema/${topic.id}`} data-face className={face}>
        <span
          className={css({
            position: 'relative',
            display: 'flex',
            justifyContent: 'center',
            w: 'full',
          })}
        >
          {others.map((mascot) => (
            <PokemonImage
              key={mascot}
              species={mascot}
              alt=""
              className={css({
                position: 'absolute',
                bottom: '0',
                w: { base: '16!', md: '20!' },
                _first: { left: '0' },
                '&:nth-child(2)': { right: '0' },
              })}
            />
          ))}
          <PokemonImage
            species={topic.mascot}
            alt=""
            className={css({ position: 'relative', mb: '1' })}
          />
        </span>
        <span className={tileName}>{topic.name}</span>
      </Link>
      {now.some(({ due }) => due) && <Due />}
    </li>
  );
};

/** What's for later school years: out of the way, and open to whoever wants to try. */
export const Later = async ({ children }: { children: ReactNode }) => {
  const t = await getTranslations('child');
  return (
    <details>
      <summary className={css({ cursor: 'pointer', color: 'action', fontWeight: 'bold', py: '3' })}>
        {t('later')}
      </summary>
      <p className={cx(muted, css({ pb: '4' }))}>{t('laterText')}</p>
      {children}
    </details>
  );
};
