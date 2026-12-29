import type { Metadata } from 'next';

import { journeyOf, REGIONS } from '@mathemon/domain/pokemon/regions';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { ballToShow } from '@/battle/ball-to-show';
import { BallParts } from '@/battle/BallParts';
import { getBattles, getChild, getPokedex, getSkills } from '@/data';
import { TEACHER } from '@/learn/teacher';
import { caughtOf } from '@/pokedex/caught';
import { GUIDE } from '@/pokedex/guide';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { Starters } from '@/pokedex/Starters';
import { Later, SkillTile, TopicTile } from '@/practice/Tiles';
import { pinnedFor, type SkillToPlay, topicsFor } from '@/practice/topics';
import { Ball } from '@/ui/Ball';
import { Page } from '@/ui/Page';
import { stack, subtitle } from '@/ui/styles';
import { face, tile, tileName, tiles } from '@/ui/tiles';

export const generateMetadata = async ({
  params,
}: PageProps<'/jugar/[child]'>): Promise<Metadata> => ({
  title: (await getChild((await params).child)).nickname,
});

const Notebook = () => (
  <svg viewBox="0 0 64 64" aria-hidden>
    <g stroke="#16233d" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" fill="none">
      <rect x="13" y="7" width="40" height="50" rx="6" fill="#ffd95a" />
      <path d="M22 7v50" />
      <path d="M9 18h8M9 32h8M9 46h8" />
      <path d="M30 21l4 4 9-9" stroke="#14693f" />
      <path d="M30 40l4 4 9-9" stroke="#14693f" />
    </g>
  </svg>
);

/** The child's own page: what to play, and what they've got. */
const ChildPage = async ({ params }: PageProps<'/jugar/[child]'>) => {
  const child = await getChild((await params).child);
  const pokedex = await getPokedex(child.id);
  const arrivedIn = REGIONS.find(({ id }) => id === pokedex.starterIn);
  if (arrivedIn) {
    return <Starters child={child} region={arrivedIn} />;
  }
  const t = await getTranslations('child');
  const battle = await getTranslations('battle');
  const caught = caughtOf(pokedex);
  const { here, next } = journeyOf(caught);
  const [states, { balls, current }] = await Promise.all([
    getSkills(child.id),
    getBattles(child.id),
  ]);
  const pinned = pinnedFor(child.schoolYear, states);
  const isPinned = ({ skill }: SkillToPlay): boolean => states.get(skill.id)?.choice === 'pinned';
  const topics = topicsFor(child.schoolYear, states);
  const now = topics.filter((topic) => topic.now.length > 0);
  const later = topics.filter((topic) => topic.now.length === 0);
  // With a single topic, as the youngest have, there's nothing to choose: its skills are here.
  const [only] = now.length === 1 ? now : [];
  return (
    <Page
      title={t('hello', { nickname: child.nickname })}
      back={{ href: '/', label: t('change') }}
      greeting={{ species: child.companion ?? GUIDE, text: t('choose') }}
    >
      {pinned.length > 0 && (
        <section className={stack()} aria-labelledby="pinned">
          <h2 id="pinned" className={subtitle}>
            {t('pinned')}
          </h2>
          <ul className={tiles}>
            {pinned.map((each) => (
              <SkillTile key={each.skill.id} {...each} child={child.id} caught={caught} />
            ))}
          </ul>
        </section>
      )}
      <ul className={tiles}>
        {only
          ? only.now
              .filter((each) => !isPinned(each))
              .map((each) => (
                <SkillTile key={each.skill.id} {...each} child={child.id} caught={caught} />
              ))
          : now.map(({ topic, now: skills }) => (
              <TopicTile key={topic.id} topic={topic} now={skills} child={child.id} />
            ))}
        <li className={cx(tile, css({ '--tone': 'token(colors.type.fighting)' }))}>
          <Link href={`/jugar/${child.id}/combate`} data-face className={face}>
            <BallParts parts={ballToShow(balls)} />
            <span className={tileName}>{battle('tile')}</span>
            <span className={css({ fontSize: 'sm' })}>
              {current === null
                ? balls.balls > 0
                  ? battle('balls', { balls: balls.balls })
                  : battle(`missing${balls.parts as 0 | 1 | 2}`)
                : battle('halfWay')}
            </span>
          </Link>
        </li>
        <li className={cx(tile, css({ '--tone': 'token(colors.type.psychic)' }))}>
          <Link href={`/jugar/${child.id}/aprender`} data-face className={face}>
            <PokemonImage species={TEACHER} alt="" />
            <span className={tileName}>{t('learn')}</span>
          </Link>
        </li>
        <li className={cx(tile, css({ '--tone': 'token(colors.dex)', color: 'white' }))}>
          <Link href={`/jugar/${child.id}/pokedex`} data-face className={face}>
            <Ball />
            <span className={tileName}>{t('pokedex')}</span>
            <span className={css({ fontSize: 'sm' })}>
              {next
                ? t('toNext', { left: next.left, here: here.name, region: next.region.name })
                : here.name}
            </span>
          </Link>
        </li>
        <li className={cx(tile, css({ '--tone': 'token(colors.type.ice)' }))}>
          <Link href={`/jugar/${child.id}/historial`} data-face className={face}>
            <Notebook />
            <span className={tileName}>{t('history')}</span>
          </Link>
        </li>
      </ul>
      {(later.length > 0 || (only && only.later.length > 0)) && (
        <Later>
          <ul className={tiles}>
            {only?.later.map((each) => (
              <SkillTile key={each.skill.id} {...each} child={child.id} caught={caught} />
            ))}
            {later.map(({ topic, now: skills }) => (
              <TopicTile key={topic.id} topic={topic} now={skills} child={child.id} />
            ))}
          </ul>
        </Later>
      )}
    </Page>
  );
};

export default ChildPage;
