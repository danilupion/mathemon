import type { Metadata } from 'next';

import { speciesOf } from '@mathemon/domain/pokemon/species';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { css, cx } from 'styled-system/css';

import { BallParts, WholeBalls } from '@/battle/BallParts';
import { type Fighter, PrepareBattle } from '@/battle/PrepareBattle';
import { getBattles, getChild, getPokedex, getSkills } from '@/data';
import { caughtOf } from '@/pokedex/caught';
import { toneOf } from '@/pokedex/tone';
import { pinnedFor, topicsFor } from '@/practice/topics';
import { Page } from '@/ui/Page';
import { button, card, stack } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('battle'))('title'),
});

/** Before a battle: the balls there are, who fights and with what. */
const PrepareBattlePage = async ({ params }: PageProps<'/jugar/[child]/combate'>) => {
  const child = await getChild((await params).child);
  const [{ balls, current }, pokedex, states] = await Promise.all([
    getBattles(child.id),
    getPokedex(child.id),
    getSkills(child.id),
  ]);
  const caught = [...caughtOf(pokedex)];
  // Whoever keeps them company goes first.
  const [first, ...others] = caught
    .toSorted((a, b) => Number(b === child.companion) - Number(a === child.companion) || a - b)
    .map((number): Fighter => ({ number, name: speciesOf(number)?.name ?? '' }));
  if (!first) {
    // They have a starter to choose before anything else.
    redirect(`/jugar/${child.id}`);
  }
  const t = await getTranslations('battle');
  const pinned = pinnedFor(child.schoolYear, states);
  const now = topicsFor(child.schoolYear, states).flatMap(({ now: skills }) => skills);
  const skills = [...new Map([...pinned, ...now].map((each) => [each.skill.id, each])).values()];
  return (
    <Page title={t('title')} back={{ href: `/jugar/${child.id}`, label: child.nickname }}>
      {current === null ? (
        <>
          <div className={cx(card, css({ display: 'flex', alignItems: 'center', gap: '3' }))}>
            {balls.balls > 0 ? (
              <WholeBalls balls={balls.balls} />
            ) : (
              <BallParts parts={balls.parts} className={css({ boxSize: '16', flexShrink: '0' })} />
            )}
            <p>
              <b>{t('balls', { balls: balls.balls })}</b>{' '}
              {balls.balls > 0 ? t('ballsText') : t(`missing${balls.parts as 0 | 1 | 2}`)}
            </p>
          </div>
          <PrepareBattle
            child={child.id}
            fighters={[first, ...others]}
            skills={skills.map(({ skill: { id, name, mascot }, level, mastered }) => ({
              id,
              name,
              mascot,
              tone: toneOf(mascot),
              isMastered: mastered.includes(level),
            }))}
          />
        </>
      ) : (
        <div className={cx(card, stack(), css({ alignItems: 'flex-start' }))}>
          <p>{t('halfWay')}</p>
          <Link href={`/combate/${current}`} className={button({ size: 'lg' })}>
            {t('continue')}
          </Link>
        </div>
      )}
    </Page>
  );
};

export default PrepareBattlePage;
